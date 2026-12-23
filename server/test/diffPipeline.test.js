import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isNoisyDiffFile,
  preparePrDiff,
  redactSecrets,
  scanDiffForSecrets,
} from '../src/services/diffPipeline.js';

// Build fake secret fixtures dynamically to avoid triggering secret scanners on the test file itself.
const FAKE_AWS_KEY = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
const FAKE_GH_TOKEN = ['ghp', '1234567890abcdefghijklmnop'].join('_');
const FAKE_PRIVATE_KEY = ['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' ');

test('isNoisyDiffFile detects lockfiles, minified bundles, and build output', () => {
  assert.equal(isNoisyDiffFile('package-lock.json'), true);
  assert.equal(isNoisyDiffFile('client/yarn.lock'), true);
  assert.equal(isNoisyDiffFile('static/app.min.js'), true);
  assert.equal(isNoisyDiffFile('dist/bundle.js'), true);
  assert.equal(isNoisyDiffFile('server/src/app.js'), false);
});

test('preparePrDiff catches fake keys in the tail even after truncation and never echoes values', () => {
  const padding = Array.from({ length: 40 }, (_, i) => `+const line${i} = ${i};`).join('\n');
  const rawDiff = [
    'diff --git a/src/big.js b/src/big.js',
    'index 1111111..2222222 100644',
    '--- a/src/big.js',
    '+++ b/src/big.js',
    '@@ -0,0 +1,42 @@',
    padding,
    `+const aws = "${FAKE_AWS_KEY}";`,
    `+const gh = "${FAKE_GH_TOKEN}";`,
  ].join('\n');

  const result = preparePrDiff(rawDiff, { maxChars: 200 });

  assert.equal(result.truncated, true);
  assert.ok(result.diff.length <= 200);
  assert.equal(result.findings.length, 2);
  assert.deepEqual(result.findings, [
    { type: 'AWS Access Key', file: 'src/big.js', line: 41 },
    { type: 'GitHub Token', file: 'src/big.js', line: 42 },
  ]);

  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes(FAKE_AWS_KEY), false);
  assert.equal(serialized.includes(FAKE_GH_TOKEN), false);
});

test('preparePrDiff skips lockfiles and minified files from sanitized diff', () => {
  const rawDiff = [
    'diff --git a/package-lock.json b/package-lock.json',
    '@@ -1 +1 @@',
    '+"lockfileVersion": 3',
    'diff --git a/assets/vendor.min.js b/assets/vendor.min.js',
    '@@ -1 +1 @@',
    '+var a=1;',
    'diff --git a/src/index.js b/src/index.js',
    '@@ -1 +1 @@',
    '+console.log("hello");',
  ].join('\n');

  const result = preparePrDiff(rawDiff);
  assert.deepEqual(result.skippedFiles, ['package-lock.json', 'assets/vendor.min.js']);
  assert.equal(result.diff.includes('lockfileVersion'), false);
  assert.equal(result.diff.includes('var a=1;'), false);
  assert.equal(result.diff.includes('console.log("hello")'), true);
});

test('scanDiffForSecrets flags .env additions (not .env.example) and private keys', () => {
  const rawDiff = [
    'diff --git a/.env b/.env',
    '@@ -0,0 +1 @@',
    '+DB_HOST=localhost',
    'diff --git a/.env.example b/.env.example',
    '@@ -0,0 +1 @@',
    '+DB_HOST=',
    'diff --git a/keys/id_rsa b/keys/id_rsa',
    '@@ -0,0 +1 @@',
    `+${FAKE_PRIVATE_KEY}`,
  ].join('\n');

  const findings = scanDiffForSecrets(rawDiff);
  assert.deepEqual(findings, [
    { type: 'Env File Change', file: '.env', line: 1 },
    { type: 'Private Key', file: 'keys/id_rsa', line: 1 },
  ]);
});

test('redactSecrets replaces matched values with placeholders', () => {
  const input = `token="${FAKE_GH_TOKEN}" key="${FAKE_AWS_KEY}"`;
  const output = redactSecrets(input);
  assert.equal(output.includes(FAKE_GH_TOKEN), false);
  assert.equal(output.includes(FAKE_AWS_KEY), false);
  assert.equal(output.includes('[REDACTED:GitHub Token]'), true);
  assert.equal(output.includes('[REDACTED:AWS Access Key]'), true);
});
