import { Octokit } from '@octokit/rest';

export function getOctokit(token = process.env.GITHUB_FALLBACK_TOKEN) {
  return new Octokit({ auth: token || undefined });
}
