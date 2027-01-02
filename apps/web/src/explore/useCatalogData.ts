import { useEffect, useState } from 'react';
import { api, ApiFailure } from '../api';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Remote<T> = { state: 'loading' | 'error' } | { state: 'ready'; data: T };

export function useCatalogData<T>(
  path: string | null,
  onExpired?: () => void,
  body?: string,
): [Remote<T>, () => void] {
  const requestKey = path && (body ?? path);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ path: string; retry: number; response: Remote<T> } | null>(
    null,
  );
  useEffect(() => {
    if (!path || !requestKey) return;
    const request = new AbortController();
    void api<T>(path, { signal: request.signal, ...(body ? { method: 'POST', body } : {}) })
      .then((data) => {
        if (!request.signal.aborted)
          setResult({ path: requestKey, retry, response: { state: 'ready', data } });
      })
      .catch((error) => {
        if (request.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 401 && onExpired) return onExpired();
        setResult({ path: requestKey, retry, response: { state: 'error' } });
      });
    return () => request.abort();
  }, [path, body, requestKey, retry, onExpired]);
  return [
    requestKey && result?.path === requestKey && result.retry === retry
      ? result.response
      : { state: 'loading' },
    () => setRetry((value) => value + 1),
  ];
}
