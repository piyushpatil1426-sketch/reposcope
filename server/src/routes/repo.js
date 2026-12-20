import { Router } from 'express';
import { getOctokit } from '../services/github.js';
import { cache } from '../services/cache.js';

const router = Router();
const NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;

router.get('/:owner/:name', async (req, res) => {
  const { owner, name } = req.params;
  if (!NAME.test(owner) || !NAME.test(name)) {
    return res.status(400).json({ error: 'Invalid repository name' });
  }

  const key = `repo:${owner}/${name}`.toLowerCase();
  const hit = cache.get(key);
  if (hit) return res.json({ ...hit, cached: true });

  const octokit = getOctokit();
  const full = `${owner}/${name}`;

  try {
    const [repo, langs, pulls, open, closed] = await Promise.all([
      octokit.rest.repos.get({ owner, repo: name }),
      octokit.rest.repos.listLanguages({ owner, repo: name }),
      octokit.rest.pulls.list({ owner, repo: name, state: 'open', per_page: 10 }),
      octokit.rest.search.issuesAndPullRequests({ q: `repo:${full} is:issue is:open`, per_page: 1 }),
      octokit.rest.search.issuesAndPullRequests({ q: `repo:${full} is:issue is:closed`, per_page: 1 }),
    ]);

    const r = repo.data;
    const result = {
      fullName: r.full_name,
      description: r.description,
      url: r.html_url,
      avatar: r.owner?.avatar_url,
      stars: r.stargazers_count,
      forks: r.forks_count,
      watchers: r.subscribers_count,
      language: r.language,
      license: r.license?.spdx_id ?? null,
      topics: r.topics ?? [],
      defaultBranch: r.default_branch,
      createdAt: r.created_at,
      pushedAt: r.pushed_at,
      issues: { open: open.data.total_count, closed: closed.data.total_count },
      languages: Object.entries(langs.data)
        .map(([language, bytes]) => ({ name: language, bytes }))
        .sort((a, b) => b.bytes - a.bytes),
      pullRequests: pulls.data.map((p) => ({
        number: p.number,
        title: p.title,
        author: p.user?.login,
        draft: p.draft,
        createdAt: p.created_at,
        url: p.html_url,
      })),
    };

    cache.set(key, result);
    res.json({ ...result, cached: false });
  } catch (err) {
    if (err.status === 404) return res.status(404).json({ error: 'Repository not found' });
    if (err.status === 403 || err.status === 429) {
      return res.status(429).json({ error: 'GitHub rate limit reached, try again soon' });
    }
    throw err;
  }
});

export default router;
