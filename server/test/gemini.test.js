import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJsonResponse } from '../src/services/gemini.js';

test('parseJsonResponse parses raw JSON directly', () => {
  assert.deepEqual(parseJsonResponse('{"ok":true,"count":2}'), { ok: true, count: 2 });
});

test('parseJsonResponse extracts JSON wrapped in prose and markdown fences', () => {
  const messy = 'Here is the JSON requested:\n```json\n{"techStack":["Node.js"],"ok":true}\n```';
  assert.deepEqual(parseJsonResponse(messy), { techStack: ['Node.js'], ok: true });
});

test('parseJsonResponse extracts outermost object even without fences', () => {
  const messy = 'Result follows:\n{"a":1,"nested":{"b":2}}\nDone.';
  assert.deepEqual(parseJsonResponse(messy), { a: 1, nested: { b: 2 } });
});

test('parseJsonResponse throws 502 on empty or invalid text', () => {
  assert.throws(() => parseJsonResponse(''), { status: 502 });
  assert.throws(() => parseJsonResponse('not json at all'), { status: 502 });
});
