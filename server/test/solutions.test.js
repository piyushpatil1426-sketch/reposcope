import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSolutions, hashProblem } from '../src/routes/solutions.js';

function createFakeDb() {
  const store = new Map();
  return {
    async query(sql, params) {
      if (sql.trim().startsWith('SELECT')) {
        const row = store.get(params[0]);
        return [row ? [row] : []];
      }
      if (sql.trim().startsWith('INSERT')) {
        const [query_hash, , github_query, results_json] = params;
        store.set(query_hash, { github_query, results_json });
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
}

test('hashProblem normalizes case and extra whitespace', () => {
  assert.equal(
    hashProblem('  Build  a   REST   API '),
    hashProblem('build a rest api')
  );
});

test('findSolutions caches by query_hash and calls Gemini/GitHub only once', async () => {
  const db = createFakeDb();
  let translateCalls = 0;
  let searchCalls = 0;
  let rankCalls = 0;

  const octokit = {
    rest: {
      search: {
        async repos() {
          searchCalls += 1;
          return {
            data: {
              items: [{ id: 1, full_name: 'expressjs/express', stargazers_count: 66000, forks_count: 10000 }],
            },
          };
        },
      },
    },
  };
  const translate = async () => { translateCalls += 1; return 'express rest api'; };
  const rank = async (_problem, candidates) => {
    rankCalls += 1;
    return [{ ...candidates[0], reason: 'Popular framework', startHere: 'lib/express.js' }];
  };

  const first = await findSolutions({ problem: 'Need a REST API', octokit, db, translate, rank });
  assert.equal(first.cached, false);
  assert.equal(first.items[0].startHere, 'lib/express.js');
  assert.deepEqual({ translateCalls, searchCalls, rankCalls }, { translateCalls: 1, searchCalls: 1, rankCalls: 1 });

  const second = await findSolutions({ problem: '  need  a rest api ', octokit, db, translate, rank });
  assert.equal(second.cached, true);
  assert.equal(second.items[0].startHere, 'lib/express.js');
  assert.deepEqual({ translateCalls, searchCalls, rankCalls }, { translateCalls: 1, searchCalls: 1, rankCalls: 1 });
});

test('findSolutions skips rank call when GitHub returns zero candidates', async () => {
  const db = createFakeDb();
  let rankCalls = 0;
  const octokit = { rest: { search: { async repos() { return { data: { items: [] } }; } } } };
  const result = await findSolutions({
    problem: 'nonexistent niche widget',
    octokit,
    db,
    translate: async () => 'nonexistent',
    rank: async () => { rankCalls += 1; return []; },
  });
  assert.equal(result.cached, false);
  assert.deepEqual(result.items, []);
  assert.equal(rankCalls, 0);
});
