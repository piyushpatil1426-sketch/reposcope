import { Router } from 'express';
import { pool } from '../db/pool.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { getOctokit } from '../services/github.js';
import { cache } from '../services/cache.js';
import { fetchRepoContext } from '../services/repoTree.js';
import { fetchPrDiffContext } from '../services/diffPipeline.js';
import { generateArchitectureGuide, generatePrAudit } from '../services/gemini.js';
import { handleGitHubError } from '../utils/handleGitHubError.js';
import { validateMermaid } from '../utils/validateMermaid.js';

const router = Router();
const NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;

function parseJsonField(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

function rowToGuide(row) {
  return {
    fullName: row.repo_full_name,
    commitSha: row.commit_sha,
    techStack: parseJsonField(row.tech_stack, []),
    coreModules: parseJsonField(row.core_modules, []),
    entryPoints: parseJsonField(row.entry_points, []),
    summaryMd: row.summary_md || '',
    mermaidDiagram: row.mermaid_diagram || '',
    cached: true,
  };
}

function rowToAudit(row) {
  return {
    fullName: row.repo_full_name,
    prNumber: Number(row.pr_number),
    headSha: row.head_sha,
    riskScore: Number(row.risk_score ?? 0),
    severity: row.severity,
    summaryMd: row.summary_md || '',
    securityFlags: parseJsonField(row.security_flags, []),
    staticFindings: parseJsonField(row.static_findings, []),
    cached: true,
  };
}

export async function auditPullRequest({
  octokit,
  db = pool,
  generateAudit = generatePrAudit,
  owner,
  name,
  prNumber,
}) {
  const prRes = await octokit.rest.pulls.get({ owner, repo: name, pull_number: prNumber });
  const pr = prRes.data;
  const fullName = pr.base?.repo?.full_name || `${owner}/${name}`;
  const headSha = pr.head.sha;

  const [rows] = await db.query(
    `SELECT repo_full_name, pr_number, head_sha, risk_score, severity,
            summary_md, security_flags, static_findings
     FROM pr_audits
     WHERE repo_full_name = ? AND pr_number = ?
     LIMIT 1`,
    [fullName, prNumber]
  );

  if (rows.length > 0 && rows[0].head_sha === headSha) {
    return rowToAudit(rows[0]);
  }

  const startedAt = Date.now();
  const context = await fetchPrDiffContext(octokit, owner, name, prNumber, undefined, pr);
  const audit = await generateAudit({
    fullName,
    prNumber,
    title: context.title,
    diff: context.diff,
    truncated: context.truncated,
    skippedFiles: context.skippedFiles,
    findings: context.findings,
  });
  const durationMs = Date.now() - startedAt;

  await db.query(
    `INSERT INTO pr_audits
       (repo_full_name, pr_number, head_sha, risk_score, severity, summary_md, security_flags, static_findings)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       head_sha = VALUES(head_sha),
       risk_score = VALUES(risk_score),
       severity = VALUES(severity),
       summary_md = VALUES(summary_md),
       security_flags = VALUES(security_flags),
       static_findings = VALUES(static_findings)`,
    [
      fullName,
      prNumber,
      headSha,
      audit.riskScore,
      audit.severity,
      audit.summaryMd,
      JSON.stringify(audit.securityFlags),
      JSON.stringify(context.findings),
    ]
  );

  return {
    fullName,
    prNumber,
    headSha,
    riskScore: audit.riskScore,
    severity: audit.severity,
    summaryMd: audit.summaryMd,
    securityFlags: audit.securityFlags,
    staticFindings: context.findings,
    durationMs,
    cached: false,
  };
}

router.get('/repo/:owner/:name', async (req, res) => {
  const owner = typeof req.params.owner === 'string' ? req.params.owner.trim() : '';
  const name = typeof req.params.name === 'string' ? req.params.name.trim() : '';
  if (!NAME.test(owner) || !NAME.test(name)) {
    return res.status(400).json({ error: 'Valid owner and name are required' });
  }

  const [rows] = await pool.query(
    `SELECT repo_full_name, commit_sha, tech_stack, core_modules, entry_points,
            summary_md, mermaid_diagram
     FROM architecture_guides
     WHERE repo_full_name = ?
     ORDER BY created_at DESC
     LIMIT 1`,
    [`${owner}/${name}`]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'No cached architecture guide yet' });
  }
  res.json(rowToGuide(rows[0]));
});

router.post('/repo', aiLimiter, async (req, res) => {
  const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

  if (!NAME.test(owner) || !NAME.test(name)) {
    return res.status(400).json({ error: 'Valid owner and name are required' });
  }

  const octokit = getOctokit();
  const metaKey = `repo-head:${owner}/${name}`.toLowerCase();

  let repoData;
  let headSha;
  const cachedMeta = cache.get(metaKey);
  if (cachedMeta) {
    repoData = cachedMeta.repoData;
    headSha = cachedMeta.headSha;
  } else {
    try {
      const repoRes = await octokit.rest.repos.get({ owner, repo: name });
      repoData = repoRes.data;

      const branchRes = await octokit.rest.repos.getBranch({
        owner,
        repo: name,
        branch: repoData.default_branch,
      });
      headSha = branchRes.data.commit.sha;
      cache.set(metaKey, { repoData, headSha }, 60);
    } catch (err) {
      if (handleGitHubError(err, res)) return;
      throw err;
    }
  }

  const fullName = repoData.full_name;
  const [rows] = await pool.query(
    `SELECT repo_full_name, commit_sha, tech_stack, core_modules, entry_points,
            summary_md, mermaid_diagram
     FROM architecture_guides
     WHERE repo_full_name = ? AND commit_sha = ?
     LIMIT 1`,
    [fullName, headSha]
  );

  if (rows.length > 0) {
    return res.json(rowToGuide(rows[0]));
  }

  let context;
  try {
    context = await fetchRepoContext(octokit, owner, name, repoData.default_branch, headSha);
  } catch (err) {
    if (handleGitHubError(err, res)) return;
    throw err;
  }

  const startedAt = Date.now();
  const guide = await generateArchitectureGuide({
    fullName,
    description: repoData.description,
    language: repoData.language,
    ...context,
  });
  const durationMs = Date.now() - startedAt;

  const mermaidCheck = validateMermaid(guide.mermaidDiagram);
  const safeMermaid = mermaidCheck.valid ? mermaidCheck.diagram : '';
  const commitSha = context.commitSha || headSha;

  await pool.query(
    `INSERT INTO architecture_guides
       (repo_full_name, commit_sha, tech_stack, core_modules, entry_points, summary_md, mermaid_diagram)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       tech_stack = VALUES(tech_stack),
       core_modules = VALUES(core_modules),
       entry_points = VALUES(entry_points),
       summary_md = VALUES(summary_md),
       mermaid_diagram = VALUES(mermaid_diagram)`,
    [
      fullName,
      commitSha,
      JSON.stringify(guide.techStack),
      JSON.stringify(guide.coreModules),
      JSON.stringify(guide.entryPoints),
      guide.summaryMd,
      safeMermaid,
    ]
  );

  res.json({
    fullName,
    commitSha,
    techStack: guide.techStack,
    coreModules: guide.coreModules,
    entryPoints: guide.entryPoints,
    summaryMd: guide.summaryMd,
    mermaidDiagram: safeMermaid,
    mermaidWarning: mermaidCheck.valid ? undefined : mermaidCheck.reason,
    durationMs,
    cached: false,
  });
});

router.post('/pr', aiLimiter, async (req, res) => {
  const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const prNumber = Number(req.body?.prNumber);

  if (!NAME.test(owner) || !NAME.test(name) || !Number.isInteger(prNumber) || prNumber < 1) {
    return res.status(400).json({ error: 'Valid owner, name, and prNumber are required' });
  }

  try {
    const result = await auditPullRequest({
      octokit: getOctokit(),
      owner,
      name,
      prNumber,
    });
    res.json(result);
  } catch (err) {
    if (handleGitHubError(err, res)) return;
    throw err;
  }
});

export default router;
