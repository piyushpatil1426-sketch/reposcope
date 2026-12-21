import { useEffect, useState } from 'react';
import axios from 'axios';
import { api } from '../api/client';

export function useDebouncedSearch(query, sort, page = 1) {
  const [state, setState] = useState({ data: null, loading: false, error: null });
  const q = query.trim();

  useEffect(() => {
    if (!q) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const res = await api.get('/api/search', {
          params: { q, sort, page },
          signal: controller.signal,
        });
        setState({ data: res.data, loading: false, error: null });
      } catch (err) {
        if (axios.isCancel(err)) return;
        const message = err.response?.data?.error || 'Could not reach the server';
        setState({ data: null, loading: false, error: message });
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, sort, page]);

  // An empty search box shows nothing, whatever the last result was
  if (!q) return { data: null, loading: false, error: null };
  return state;
}