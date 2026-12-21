import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMermaid } from '../src/utils/validateMermaid.js';

test('validateMermaid accepts a clean flowchart and strips mermaid fences', () => {
  const raw = '```mermaid\nflowchart LR\n  A[Client] --> B[API]\n```';
  const result = validateMermaid(raw);
  assert.equal(result.valid, true);
  assert.equal(result.diagram, 'flowchart LR\n  A[Client] --> B[API]');
});

test('validateMermaid rejects unsupported headers and empty input', () => {
  assert.equal(validateMermaid('').valid, false);
  assert.equal(validateMermaid(null).valid, false);
  assert.equal(validateMermaid('pie\n  "A" : 10').valid, false);
});

test('validateMermaid rejects unsafe directives and script payloads', () => {
  assert.equal(
    validateMermaid('%%{init: {"securityLevel": "loose"}}%%\nflowchart LR\n  A --> B').valid,
    false
  );
  assert.equal(
    validateMermaid('flowchart LR\n  A --> B\n  click A "https://example.com"').valid,
    false
  );
  assert.equal(
    validateMermaid('flowchart LR\n  A["<script>alert(1)</script>"] --> B').valid,
    false
  );
  assert.equal(
    validateMermaid('flowchart LR\n  A["javascript:alert(1)"] --> B').valid,
    false
  );
});

test('validateMermaid rejects diagrams over maximum length', () => {
  const huge = `flowchart LR\n${'  A --> B\n'.repeat(1000)}`;
  assert.equal(validateMermaid(huge).valid, false);
});
