const STATUS_MAP = {
  403: { status: 429, error: 'GitHub rate limit reached, try again soon' },
  404: { status: 404, error: 'Repository not found' },
  422: { status: 422, error: 'Invalid GitHub search query' },
  429: { status: 429, error: 'GitHub rate limit reached, try again soon' },
};

/**
 * Maps known GitHub API errors to clean JSON responses.
 * Returns true if the response was sent, false otherwise.
 */
export function handleGitHubError(err, res) {
  const mapped = STATUS_MAP[err?.status];
  if (!mapped) return false;
  res.status(mapped.status).json({ error: mapped.error });
  return true;
}
