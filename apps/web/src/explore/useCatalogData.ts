import { useEffect, useState } from 'react';
import { api } from '../api';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Remote<T> = { state: 'loading' | 'error' } | { state: 'ready'; data: T };

export function useCatalogData<T>(path: string | null): [Remote<T>, () => void] {
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ path: string; retry: number; response: Remote<T> } | null>(
    null,
  );
  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    void api<T>(path, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setResult({ path, retry, response: { state: 'ready', data } });
      })
      .catch(() => {
        if (!request.signal.aborted) setResult({ path, retry, response: { state: 'error' } });
      });
    return () => request.abort();
  }, [path, retry]);
  return [
    path && result?.path === path && result.retry === retry
      ? result.response
      : { state: 'loading' },
    () => setRetry((value) => value + 1),
  ];
}
