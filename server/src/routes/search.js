import { Router } from 'express';
import { getOctokit } from '../services/github.js';
import { cache } from '../services/cache.js';
import { mapRepo } from '../utils/mapRepo.js';
import { handleGitHubError } from '../utils/handleGitHubError.js';

const router = Router();
const SORTS = ['stars', 'forks', 'updated', 'best'];
const GITHUB_URL_RE = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git|\/.*)?$/i;

export function normalizeSearchQuery(raw) {
  const match = raw.match(GITHUB_URL_RE);
  return match ? `repo:${match[1]}/${match[2]}` : raw;
}

router.get('/', async (req, res) => {
  const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!rawQ || rawQ.length > 256) {
    return res.status(400).json({ error: 'q is required (max 256 characters)' });
  }
  const q = normalizeSearchQuery(rawQ);

  const sort = SORTS.includes(req.query.sort) ? req.query.sort : 'stars';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 50);

  const key = JSON.stringify([q, sort, order, page]);
  const hit = cache.get(key);
  if (hit) return res.json({ ...hit, cached: true });

  try {
    const { data, headers } = await getOctokit().rest.search.repos({
      q,
      sort: sort === 'best' ? undefined : sort,
      order,
      page,
      per_page: 20,
    });

    const result = {
      total: data.total_count,
      items: data.items.map(mapRepo),
      rateLimitRemaining: headers['x-ratelimit-remaining'],
    };

    cache.set(key, result);
    res.json({ ...result, cached: false });
  } catch (err) {
    if (handleGitHubError(err, res)) return;
    throw err;
  }
});

export default router;
