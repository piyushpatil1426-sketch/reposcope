import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { mapRepo } from '../src/utils/mapRepo.js';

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

test('GET /api/repo rejects invalid repository names', async () => {
  const res = await fetch(`${base}/api/repo/.bad/repo`);
  assert.equal(res.status, 400);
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
