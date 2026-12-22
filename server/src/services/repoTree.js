const IGNORED_DIRS = [
  'node_modules/',
  'dist/',
  'build/',
  'out/',
  'coverage/',
  '.git/',
  '.next/',
  '.nuxt/',
  '.cache/',
  '__pycache__/',
  'vendor/',
  'target/',
  '.venv/',
  'venv/',
];

const IGNORED_FILES = new Set([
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

const IGNORED_EXTENSIONS = [
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg',
  '.woff', '.woff2', '.ttf', '.eot',
  '.pdf', '.zip', '.tar', '.gz',
  '.mp4', '.mp3', '.wav',
  '.exe', '.dll', '.so', '.dylib', '.class', '.pyc',
  '.map', '.min.js', '.min.css', '.wasm', '.db', '.sqlite',
];

const DEFAULT_MAX_FILES = 200;
const DEFAULT_MAX_TREE_CHARS = 12000;
const DEFAULT_MAX_README_CHARS = 8000;

function isNoisyPath(filePath) {
  const lower = filePath.toLowerCase();
  const baseName = filePath.split('/').pop();

  if (IGNORED_FILES.has(baseName)) return true;
  if (IGNORED_DIRS.some((dir) => lower.startsWith(dir) || lower.includes(`/${dir}`))) return true;
  if (IGNORED_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  return false;
}

/**
 * Filters noisy paths from a Git tree response and caps size to a token budget.
 */
export function filterAndCapTree(
  entries,
  { maxFiles = DEFAULT_MAX_FILES, maxChars = DEFAULT_MAX_TREE_CHARS } = {}
) {
  const filtered = entries
    .filter((entry) => entry && entry.path && (!entry.type || entry.type === 'blob'))
    .map((entry) => entry.path)
    .filter((filePath) => !isNoisyPath(filePath))
    .sort((a, b) => {
      const depthDiff = a.split('/').length - b.split('/').length;
      return depthDiff !== 0 ? depthDiff : a.localeCompare(b);
    });

  const files = [];
  let charCount = 0;
  let truncated = false;

  for (const filePath of filtered) {
    const nextChars = charCount + filePath.length + (files.length > 0 ? 1 : 0);
    if (files.length >= maxFiles || nextChars > maxChars) {
      truncated = true;
      break;
    }
    files.push(filePath);
    charCount = nextChars;
  }

  return { files, truncated };
}

/**
 * Trims and caps README text to stay within the AI prompt budget.
 */
export function truncateReadme(text, maxChars = DEFAULT_MAX_README_CHARS) {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (clean.length <= maxChars) {
    return { readme: clean, readmeTruncated: false };
  }
  return { readme: clean.slice(0, maxChars), readmeTruncated: true };
}

/**
 * Fetches default branch HEAD SHA, filtered recursive tree, and README from GitHub.
 */
export async function fetchRepoContext(octokit, owner, name, defaultBranch, knownSha) {
  const commitSha =
    knownSha ||
    (
      await octokit.rest.repos.getBranch({
        owner,
        repo: name,
        branch: defaultBranch,
      })
    ).data.commit.sha;

  const [treeRes, readmeRaw] = await Promise.all([
    octokit.rest.git.getTree({
      owner,
      repo: name,
      tree_sha: commitSha,
      recursive: 'true',
    }),
    octokit.rest.repos
      .getReadme({ owner, repo: name })
      .then((res) =>
        res.data?.content ? Buffer.from(res.data.content, 'base64').toString('utf8') : ''
      )
      .catch((err) => {
        if (err.status === 404) return '';
        throw err;
      }),
  ]);

  const { files, truncated } = filterAndCapTree(treeRes.data.tree || []);
  const { readme, readmeTruncated } = truncateReadme(readmeRaw);

  return {
    commitSha,
    files,
    treeTruncated: Boolean(treeRes.data.truncated || truncated),
    readme,
    readmeTruncated,
  };
}
