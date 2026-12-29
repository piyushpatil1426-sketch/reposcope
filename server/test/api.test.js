import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { mapRepo } from '../src/utils/mapRepo.js';
import { handleGitHubError } from '../src/utils/handleGitHubError.js';
import { normalizeSearchQuery } from '../src/routes/search.js';

let server;
let base;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

test('GET /api/health returns ok', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test('GET /api/search without q returns 400', async () => {
  const res = await fetch(`${base}/api/search`);
  assert.equal(res.status, 400);
});

test('GET /api/search rejects a query over 256 characters', async () => {
  const res = await fetch(`${base}/api/search?q=${'a'.repeat(300)}`);
  assert.equal(res.status, 400);
});

test('GET /api/repo rejects an invalid name', async () => {
  const res = await fetch(`${base}/api/repo/a%20b/c`);
  assert.equal(res.status, 400);
});

test('POST /api/analyze/repo rejects missing or invalid owner/name', async () => {
  const missing = await fetch(`${base}/api/analyze/repo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(missing.status, 400);

  const invalid = await fetch(`${base}/api/analyze/repo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner: 'bad name', name: 'repo' }),
  });
  assert.equal(invalid.status, 400);
});

test('POST /api/analyze/pr rejects invalid owner, name, or prNumber', async () => {
  const badPr = await fetch(`${base}/api/analyze/pr`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner: 'octo', name: 'repo', prNumber: 0 }),
  });
  assert.equal(badPr.status, 400);

  const nonInt = await fetch(`${base}/api/analyze/pr`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner: 'octo', name: 'repo', prNumber: 'abc' }),
  });
  assert.equal(nonInt.status, 400);
});

test('GET /api/discover rejects an invalid feed type', async () => {
  const res = await fetch(`${base}/api/discover?type=unknown`);
  assert.equal(res.status, 400);
});

test('POST /api/solutions/find rejects missing or oversized problem', async () => {
  const missing = await fetch(`${base}/api/solutions/find`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(missing.status, 400);

  const tooLong = await fetch(`${base}/api/solutions/find`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ problem: 'a'.repeat(501) }),
  });
  assert.equal(tooLong.status, 400);
});

test('mapRepo converts a GitHub repo to our shape', () => {
  const result = mapRepo({
    id: 1,
    full_name: 'octo/repo',
    description: null,
    stargazers_count: 10,
    forks_count: 2,
    language: 'JavaScript',
    updated_at: '2026-01-01T00:00:00Z',
    owner: { avatar_url: 'https://example.com/a.png' },
  });
  assert.equal(result.fullName, 'octo/repo');
  assert.equal(result.stars, 10);
  assert.equal(result.avatar, 'https://example.com/a.png');
});

test('mapRepo handles a missing owner', () => {
  assert.equal(mapRepo({ id: 2, full_name: 'a/b' }).avatar, undefined);
});

test('handleGitHubError maps known GitHub statuses and ignores others', () => {
  const makeRes = () => {
    const out = {};
    const res = {
      status(code) {
        out.status = code;
        return res;
      },
      json(body) {
        out.body = body;
      },
    };
    return { res, out };
  };

  for (const [input, expectedStatus] of [
    [403, 429],
    [404, 404],
    [422, 422],
    [429, 429],
  ]) {
    const { res, out } = makeRes();
    assert.equal(handleGitHubError({ status: input }, res), true);
    assert.equal(out.status, expectedStatus);
    assert.ok(out.body.error);
  }

  const { res, out } = makeRes();
  assert.equal(handleGitHubError({ status: 500 }, res), false);
  assert.equal(out.status, undefined);
});

test('normalizeSearchQuery converts GitHub repo URLs to repo: qualifiers', () => {
  assert.equal(
    normalizeSearchQuery('https://github.com/sunbeam-cms-internship/course_management_system'),
    'repo:sunbeam-cms-internship/course_management_system'
  );
  assert.equal(
    normalizeSearchQuery('https://github.com/vitejs/vite.git'),
    'repo:vitejs/vite'
  );
  assert.equal(
    normalizeSearchQuery('https://github.com/facebook/react/issues'),
    'repo:facebook/react'
  );
  assert.equal(normalizeSearchQuery('react language:js'), 'react language:js');
});
