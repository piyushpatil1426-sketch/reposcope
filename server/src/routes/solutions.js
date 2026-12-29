import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { getOctokit } from '../services/github.js';
import { translateProblemToQuery, rankSolutionRepos } from '../services/gemini.js';
import { handleGitHubError } from '../utils/handleGitHubError.js';
import { mapRepo } from '../utils/mapRepo.js';

const router = Router();

export function hashProblem(text) {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, ' ');
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

function parseResults(value) {
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value : [];
}

export async function findSolutions({
  problem,
  octokit = getOctokit(),
  db = pool,
  translate = translateProblemToQuery,
  rank = rankSolutionRepos,
}) {
  const queryHash = hashProblem(problem);
  const [rows] = await db.query(
    'SELECT github_query, results_json FROM solution_searches WHERE query_hash = ? LIMIT 1',
    [queryHash]
  );

  if (rows.length > 0) {
    return {
      problem,
      githubQuery: rows[0].github_query,
      items: parseResults(rows[0].results_json),
      cached: true,
    };
  }

  const startedAt = Date.now();
  const githubQuery = await translate(problem);
  const { data } = await octokit.rest.search.repos({
    q: githubQuery,
    sort: 'stars',
    order: 'desc',
    per_page: 12,
  });

  const candidates = (data.items || []).map(mapRepo);
  const items = candidates.length > 0 ? await rank(problem, candidates) : [];
  const durationMs = Date.now() - startedAt;

  await db.query(
    `INSERT INTO solution_searches (query_hash, problem_text, github_query, results_json)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE github_query = VALUES(github_query), results_json = VALUES(results_json)`,
    [queryHash, problem, githubQuery, JSON.stringify(items)]
  );

  return { problem, githubQuery, items, durationMs, cached: false };
}

router.post('/find', aiLimiter, async (req, res) => {
  const problem = typeof req.body?.problem === 'string' ? req.body.problem.trim() : '';
  if (!problem || problem.length > 500) {
    return res.status(400).json({ error: 'problem is required (max 500 characters)' });
  }

  try {
    res.json(await findSolutions({ problem }));
  } catch (err) {
    if (handleGitHubError(err, res)) return;
    throw err;
  }
});

export default router;
