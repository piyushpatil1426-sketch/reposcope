import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditPullRequest } from '../src/routes/analyze.js';

function createFakeDb() {
  const store = new Map();
  return {
    async query(sql, params) {
      if (sql.trim().startsWith('SELECT')) {
        const key = `${params[0]}#${params[1]}`;
        const row = store.get(key);
        return [row ? [row] : []];
      }
      if (sql.trim().startsWith('INSERT')) {
        const [
          repo_full_name,
          pr_number,
          head_sha,
          risk_score,
          severity,
          summary_md,
          security_flags,
          static_findings,
        ] = params;
        store.set(`${repo_full_name}#${pr_number}`, {
          repo_full_name,
          pr_number,
          head_sha,
          risk_score,
          severity,
          summary_md,
          security_flags,
          static_findings,
        });
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
}

function createFakeOctokit(getHeadSha) {
  let diffCalls = 0;
  return {
    get diffCalls() {
      return diffCalls;
    },
    rest: {
      pulls: {
        async get({ mediaType }) {
          if (mediaType?.format === 'diff') {
            diffCalls += 1;
            return {
              data: [
                'diff --git a/src/a.js b/src/a.js',
                '@@ -1 +1 @@',
                '+export const ok = true;',
              ].join('\n'),
            };
          }
          return {
            data: {
              head: { sha: getHeadSha() },
              base: { repo: { full_name: 'octo/repo' } },
              title: 'Test PR',
              user: { login: 'octocat' },
              state: 'open',
            },
          };
        },
      },
    },
  };
}

test('auditPullRequest calls Gemini once per head_sha and caches repeat requests', async () => {
  let currentSha = 'sha-commit-1';
  let geminiCalls = 0;
  const db = createFakeDb();
  const octokit = createFakeOctokit(() => currentSha);
  const generateAudit = async () => {
    geminiCalls += 1;
    return {
      riskScore: 25,
      severity: 'low',
      summaryMd: 'Looks good.',
      securityFlags: [],
    };
  };

  const first = await auditPullRequest({
    octokit,
    db,
    generateAudit,
    owner: 'octo',
    name: 'repo',
    prNumber: 42,
  });
  assert.equal(first.cached, false);
  assert.equal(first.headSha, 'sha-commit-1');
  assert.equal(geminiCalls, 1);
  assert.equal(octokit.diffCalls, 1);

  // Repeat request with the same PR commit should hit cache and skip both diff fetch and Gemini.
  const second = await auditPullRequest({
    octokit,
    db,
    generateAudit,
    owner: 'octo',
    name: 'repo',
    prNumber: 42,
  });
  assert.equal(second.cached, true);
  assert.equal(second.headSha, 'sha-commit-1');
  assert.equal(geminiCalls, 1);
  assert.equal(octokit.diffCalls, 1);

  // A new commit on the PR should invalidate the cache and re-run Gemini.
  currentSha = 'sha-commit-2';
  const third = await auditPullRequest({
    octokit,
    db,
    generateAudit,
    owner: 'octo',
    name: 'repo',
    prNumber: 42,
  });
  assert.equal(third.cached, false);
  assert.equal(third.headSha, 'sha-commit-2');
  assert.equal(geminiCalls, 2);
  assert.equal(octokit.diffCalls, 2);
});
