import { Router } from 'express';
import { pool } from '../db/pool.js';

const router = Router();
const FEED_TYPES = new Set(['trending', 'famous', 'suggested']);

function mapFeatured(row) {
  return {
    id: row.id,
    fullName: row.repo_full_name,
    type: row.feed_type,
    category: row.category,
    description: row.description,
    language: row.language,
    stars: Number(row.stars ?? 0),
    aiObjective: row.ai_objective,
    aiWhoItsFor: row.ai_who_its_for,
    avatar: row.avatar_url,
  };
}

router.get('/', async (req, res) => {
  const type = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : 'trending';
  if (!FEED_TYPES.has(type)) {
    return res.status(400).json({ error: 'type must be trending, famous, or suggested' });
  }

  const category =
    typeof req.query.category === 'string' && req.query.category.trim()
      ? req.query.category.trim().toLowerCase()
      : 'all';

  const params = [type];
  let where = 'WHERE feed_type = ?';
  if (category !== 'all') {
    where += ' AND category = ?';
    params.push(category);
  }

  const [rows] = await pool.query(
    `SELECT id, repo_full_name, feed_type, category, description, language,
            stars, ai_objective, ai_who_its_for, avatar_url
     FROM featured_repos
     ${where}
     ORDER BY stars DESC
     LIMIT 24`,
    params
  );

  const [catRows] = await pool.query(
    'SELECT DISTINCT category FROM featured_repos WHERE feed_type = ? ORDER BY category',
    [type]
  );

  res.json({
    type,
    category,
    categories: catRows.map((c) => c.category),
    items: rows.map(mapFeatured),
  });
});

export default router;
