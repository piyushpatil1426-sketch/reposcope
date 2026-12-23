const LOCKFILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'composer.lock',
  'Cargo.lock',
  'poetry.lock',
  'Gemfile.lock',
  'go.sum',
]);

const NOISY_DIRS = ['node_modules/', 'dist/', 'build/', 'coverage/', 'vendor/'];
const NOISY_EXTENSIONS = ['.min.js', '.min.css', '.bundle.js', '.map', '.snap'];

const SAFE_ENV_NAMES = new Set(['.env.example', '.env.sample', '.env.template', '.env.dist']);

const SECRET_RULES = [
  { type: 'AWS Access Key', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  {
    type: 'GitHub Token',
    pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b/g,
  },
  { type: 'Private Key', pattern: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g },
  { type: 'Google API Key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { type: 'Stripe Secret Key', pattern: /\bsk_(?:live|test)_[0-9A-Za-z]{20,}\b/g },
  { type: 'Slack Token', pattern: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
  {
    type: 'Hardcoded Secret',
    pattern:
      /\b(?:api_?key|secret|password|auth_?token|access_?token)\b\s*[:=]\s*['"][A-Za-z0-9_\-./+=]{12,}['"]/gi,
  },
];

const DEFAULT_MAX_DIFF_CHARS = 24000;

function getBaseName(filePath) {
  return filePath.split('/').pop();
}

function isEnvFile(filePath) {
  const base = getBaseName(filePath).toLowerCase();
  if (SAFE_ENV_NAMES.has(base)) return false;
  return base === '.env' || base.startsWith('.env.');
}


export function isNoisyDiffFile(filePath) {
  const lower = filePath.toLowerCase();
  const base = getBaseName(filePath);
  if (LOCKFILES.has(base)) return true;
  if (NOISY_DIRS.some((dir) => lower.startsWith(dir) || lower.includes(`/${dir}`))) return true;
  if (NOISY_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  return false;
}


function splitDiffByFile(rawDiff) {
  if (typeof rawDiff !== 'string' || !rawDiff.trim()) return [];

  const chunks = rawDiff.split(/^(?=diff --git )/m).filter(Boolean);
  return chunks.map((content) => {
    const headerMatch = content.match(/^diff --git a\/(.+?) b\/(.+?)\r?$/m);
    const file = headerMatch ? headerMatch[2].replace(/^"|"$/g, '') : 'unknown';
    return { file, content };
  });
}


export function scanDiffForSecrets(rawDiff) {
  const sections = splitDiffByFile(rawDiff);
  const findings = [];
  const seen = new Set();

  const record = (type, file, line) => {
    const key = `${type}|${file}|${line}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ type, file, line });
  };

  for (const { file, content } of sections) {
    if (isEnvFile(file)) {
      record('Env File Change', file, 1);
    }

    const lines = content.split(/\r?\n/);
    let currentLine = 0;

    for (const line of lines) {
      const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (hunk) {
        currentLine = Number(hunk[1]);
        continue;
      }

      if (line.startsWith('+++') || line.startsWith('---')) continue;

      if (line.startsWith('+')) {
        const addedText = line.slice(1);
        for (const { type, pattern } of SECRET_RULES) {
          pattern.lastIndex = 0;
          if (pattern.test(addedText)) {
            record(type, file, currentLine || 1);
          }
        }
        currentLine += 1;
      } else if (!line.startsWith('-') && currentLine > 0) {
        currentLine += 1;
      }
    }
  }

  return findings;
}

/**
 * Redacts matched secret values from diff text before sending to the AI model.
 */
export function redactSecrets(text) {
  if (typeof text !== 'string') return '';
  let redacted = text;
  for (const { type, pattern } of SECRET_RULES) {
    pattern.lastIndex = 0;
    redacted = redacted.replace(pattern, `[REDACTED:${type}]`);
  }
  return redacted;
}

/**
 * Strips lockfiles/minified files, redacts secrets, and truncates to a character budget.
 */
export function sanitizeDiff(rawDiff, { maxChars = DEFAULT_MAX_DIFF_CHARS } = {}) {
  const sections = splitDiffByFile(rawDiff);
  const originalChars = typeof rawDiff === 'string' ? rawDiff.length : 0;
  const skippedFiles = [];
  const keptSections = [];

  for (const { file, content } of sections) {
    if (isNoisyDiffFile(file)) {
      skippedFiles.push(file);
      continue;
    }
    keptSections.push(redactSecrets(content.trimEnd()));
  }

  const joined = keptSections.join('\n\n');
  const truncated = joined.length > maxChars;
  const diff = truncated ? joined.slice(0, maxChars) : joined;

  return { diff, skippedFiles, truncated, originalChars };
}


export function preparePrDiff(rawDiff, options) {
  const findings = scanDiffForSecrets(rawDiff);
  const sanitized = sanitizeDiff(rawDiff, options);
  return { findings, ...sanitized };
}


export async function fetchPrDiffContext(octokit, owner, name, prNumber, options, knownPr) {
  const [pr, diffRes] = await Promise.all([
    knownPr
      ? Promise.resolve(knownPr)
      : octokit.rest.pulls.get({ owner, repo: name, pull_number: prNumber }).then((r) => r.data),
    octokit.rest.pulls.get({
      owner,
      repo: name,
      pull_number: prNumber,
      mediaType: { format: 'diff' },
    }),
  ]);

  const rawDiff = typeof diffRes.data === 'string' ? diffRes.data : '';
  const prepared = preparePrDiff(rawDiff, options);

  return {
    headSha: pr.head.sha,
    title: pr.title,
    author: pr.user?.login || 'unknown',
    state: pr.state,
    ...prepared,
  };
}
