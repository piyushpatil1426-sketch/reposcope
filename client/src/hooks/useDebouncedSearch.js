import { useState, useEffect } from 'react';
import { searchRepos } from '../api/search';

const INITIAL_STATE = {
  query: '',
  results: [],
  loading: false,
  error: null,
  cached: false,
};

/**
 * Debounced GitHub repository search hook with AbortController cancellation.
 */
export function useDebouncedSearch(query, delay = 400) {
  const [state, setState] = useState(INITIAL_STATE);
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState((prev) => ({
        ...prev,
        query: trimmed,
        loading: true,
        error: null,
        cached: false,
      }));

      try {
        const data = await searchRepos(trimmed, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setState({
            query: trimmed,
            results: data.items || data.results || [],
            loading: false,
            error: null,
            cached: Boolean(data.cached),
          });
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
          return;
        }
        const message =
          err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          'Something went wrong while searching. Please try again.';
        if (!controller.signal.aborted) {
          setState({
            query: trimmed,
            results: [],
            loading: false,
            error: message,
            cached: false,
          });
        }
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, delay]);

  if (!trimmed) {
    return { results: [], loading: false, error: null, cached: false, settled: false };
  }

  return {
    results: state.results,
    loading: state.loading,
    error: state.error,
    cached: state.cached,
    settled: state.query === trimmed && !state.loading,
  };
}
