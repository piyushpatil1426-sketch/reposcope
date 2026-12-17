import { api } from './client';

/**
 * Search GitHub repositories via the RepoScope backend API.
 */
export async function searchRepos(query, { signal } = {}) {
  const { data } = await api.get('/api/search', {
    params: { q: query },
    signal,
    timeout: 10000,
  });
  return data;
}
