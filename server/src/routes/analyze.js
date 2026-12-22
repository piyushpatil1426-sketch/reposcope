import { Router } from 'express';
import { pool } from '../db/pool.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { getOctokit } from '../services/github.js';
import { fetchRepoContext } from '../services/repoTree.js';
import { generateArchitectureGuide } from '../services/gemini.js';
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

router.post('/repo', aiLimiter, async (req, res) => {
  const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

  if (!NAME.test(owner) || !NAME.test(name)) {
    return res.status(400).json({ error: 'Valid owner and name are required' });
  }

  const octokit = getOctokit();

  let repoData;
  let headSha;
  try {
    const repoRes = await octokit.rest.repos.get({ owner, repo: name });
    repoData = repoRes.data;

    const branchRes = await octokit.rest.repos.getBranch({
      owner,
      repo: name,
      branch: repoData.default_branch,
    });
    headSha = branchRes.data.commit.sha;
  } catch (err) {
    if (handleGitHubError(err, res)) return;
    throw err;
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

  const guide = await generateArchitectureGuide({
    fullName,
    description: repoData.description,
    language: repoData.language,
    ...context,
  });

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
    cached: false,
  });
});

export default router;
