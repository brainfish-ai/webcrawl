'use client';

import { useCallback, useRef, useState } from 'react';
import type { SearchResult } from '@/lib/webcrawl';

export type SearchStatus = 'idle' | 'loading' | 'done' | 'setup' | 'error';

export interface SearchState {
  status: SearchStatus;
  results: SearchResult[];
  error: string | null;
  query: string;
}

const initial: SearchState = { status: 'idle', results: [], error: null, query: '' };

export function useCollectionSearch(endpoint: string, k = 5) {
  const [state, setState] = useState<SearchState>(initial);
  const seq = useRef(0);

  const run = useCallback(
    async (q: string): Promise<SearchState> => {
      const query = q.trim();
      if (!query) return initial;
      const id = ++seq.current;
      setState((s) => ({ ...s, status: 'loading', error: null, query }));

      let next: SearchState;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: query, k }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 503 && data.setup) {
          next = { status: 'setup', results: [], error: data.error, query };
        } else if (!res.ok) {
          next = { status: 'error', results: [], error: data.error || `Search failed (${res.status}).`, query };
        } else {
          next = { status: 'done', results: data.results ?? [], error: null, query };
        }
      } catch {
        next = { status: 'error', results: [], error: 'Could not reach the server. Check your connection and try again.', query };
      }

      if (id === seq.current) setState(next);
      return next;
    },
    [endpoint, k],
  );

  const reset = useCallback(() => setState(initial), []);

  return { ...state, run, reset };
}
