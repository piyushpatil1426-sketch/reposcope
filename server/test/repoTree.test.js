import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterAndCapTree, truncateReadme } from '../src/services/repoTree.js';

test('filterAndCapTree removes noise, non-blobs, and prioritizes shallower files', () => {
  const entries = [
    { type: 'tree', path: 'src' },
    { type: 'blob', path: 'node_modules/pkg/index.js' },
    { type: 'blob', path: 'client/dist/bundle.js' },
    { type: 'blob', path: 'package-lock.json' },
    { type: 'blob', path: 'assets/logo.png' },
    { type: 'blob', path: 'src/deep/nested/file.js' },
    { type: 'blob', path: 'src/index.js' },
    { type: 'blob', path: 'package.json' },
  ];

  const { files, truncated } = filterAndCapTree(entries);
  assert.equal(truncated, false);
  assert.deepEqual(files, ['package.json', 'src/index.js', 'src/deep/nested/file.js']);
});

test('filterAndCapTree respects maxFiles and maxChars caps', () => {
  const entries = Array.from({ length: 10 }, (_, i) => ({
    type: 'blob',
    path: `file-${i}.js`,
  }));

  const byCount = filterAndCapTree(entries, { maxFiles: 3 });
  assert.equal(byCount.files.length, 3);
  assert.equal(byCount.truncated, true);

  const byChars = filterAndCapTree(entries, { maxChars: 20 });
  assert.equal(byChars.truncated, true);
  assert.ok(byChars.files.join('\n').length <= 20);
});

test('truncateReadme caps long README content', () => {
  assert.deepEqual(truncateReadme('  hello  ', 10), {
    readme: 'hello',
    readmeTruncated: false,
  });

  const long = truncateReadme('a'.repeat(50), 10);
  assert.equal(long.readme.length, 10);
  assert.equal(long.readmeTruncated, true);
});
