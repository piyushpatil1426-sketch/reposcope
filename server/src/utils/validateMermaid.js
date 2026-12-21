const ALLOWED_HEADERS = [
  'flowchart',
  'graph',
  'sequenceDiagram',
  'classDiagram',
  'erDiagram',
  'stateDiagram-v2',
  'stateDiagram',
];

const UNSAFE_PATTERNS = [
  { pattern: /%%\{[\s\S]*?\}%%/, reason: 'Mermaid init directives are not allowed' },
  { pattern: /^\s*click\s+/im, reason: 'Mermaid click directives are not allowed' },
  { pattern: /<\s*script\b/i, reason: 'Script tags are not allowed' },
  { pattern: /javascript\s*:/i, reason: 'javascript: URLs are not allowed' },
  { pattern: /\bon[a-z]+\s*=/i, reason: 'Inline event handlers are not allowed' },
];

const MAX_DIAGRAM_CHARS = 8000;

/**
 * Strips markdown fences and validates/sanitizes a Mermaid diagram definition.
 */
export function validateMermaid(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, reason: 'Diagram must be a string', diagram: '' };
  }

  let diagram = raw.trim();

  const fenceMatch = diagram.match(/^```(?:mermaid)?\s*\r?\n([\s\S]*?)\r?\n?```$/i);
  if (fenceMatch) {
    diagram = fenceMatch[1].trim();
  }

  if (!diagram) {
    return { valid: false, reason: 'Diagram is empty', diagram: '' };
  }

  if (diagram.length > MAX_DIAGRAM_CHARS) {
    return { valid: false, reason: 'Diagram exceeds maximum length', diagram };
  }

  for (const { pattern, reason } of UNSAFE_PATTERNS) {
    if (pattern.test(diagram)) {
      return { valid: false, reason, diagram };
    }
  }

  const firstLine = diagram.split(/\r?\n/, 1)[0].trim();
  const hasAllowedHeader = ALLOWED_HEADERS.some(
    (header) => firstLine === header || firstLine.startsWith(`${header} `)
  );

  if (!hasAllowedHeader) {
    return { valid: false, reason: `Unsupported diagram header: "${firstLine}"`, diagram };
  }

  return { valid: true, diagram };
}
