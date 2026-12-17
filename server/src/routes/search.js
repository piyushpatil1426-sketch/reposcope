import { Router } from 'express';
import { getOctokit } from '../services/github.js';
import { cache } from '../services/cache.js';

const router = Router();
const SORTS = ['stars', 'forks', 'updated', 'best'];

router.get('/', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > 256) {
    return res.status(400).json({ error: 'q is required (max 256 characters)' });
  }

  const sort = SORTS.includes(req.query.sort) ? req.query.sort : 'stars';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 50);

  const key = JSON.stringify([q, sort, order, page]);
  const hit = cache.get(key);
  if (hit) return res.json({ ...hit, cached: true });

  const { data, headers } = await getOctokit().rest.search.repos({
    q,
    sort: sort === 'best' ? undefined : sort,
    order,
    page,
    per_page: 20,
  });

  const result = {
    total: data.total_count,
    items: data.items.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      description: r.description,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language,
      updatedAt: r.updated_at,
      avatar: r.owner?.avatar_url,
    })),
    rateLimitRemaining: headers['x-ratelimit-remaining'],
  };

  cache.set(key, result);
  res.json({ ...result, cached: false });
});

export default router;
