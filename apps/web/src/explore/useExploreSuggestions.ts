import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { placeDetail, searchPlaces, type PlaceSuggestion, type SelectedPlace } from '../map/goong';
import { passesCatalogFilters, type SharedDiscoveryFilters } from './sharedDiscoveryState';
import type { CatalogPlace } from './catalogPlace';

type Point = { lat: number; lng: number };
type State = { query: string; items: PlaceSuggestion[]; error?: boolean };
const empty: PlaceSuggestion[] = [];

export function useExploreSuggestions(
  filters: SharedDiscoveryFilters,
  enabled: boolean,
  center?: Point,
) {
  const query = enabled ? filters.q.trim() : '';
  const [state, setState] = useState<State>();
  const [revision, retry] = useState(0);
  const [detail, setDetail] = useState<SelectedPlace>();
  const [pending, setPending] = useState('');
  const [failed, setFailed] = useState('');
  const selection = useRef<AbortController>();
  // Moving to a selected pin must not reissue a paid autocomplete request.
  const origin = useRef(center);
  useEffect(() => {
    origin.current = center;
  }, [center]);
  useEffect(() => {
    setDetail(undefined);
    setPending('');
    setFailed('');
    setState(undefined);
    if (query.length < 2 || query.length > 120) return;
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      void searchPlaces(
        query,
        'all',
        origin.current ?? { lat: 21.0285, lng: 105.8542 },
        request.signal,
        true,
      )
        .then((items) => {
          if (!request.signal.aborted) setState({ query, items });
        })
        .catch(() => {
          if (!request.signal.aborted) setState({ query, items: [], error: true });
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      request.abort();
      selection.current?.abort();
    };
  }, [query, revision]);
  const items = state?.query === query ? state.items : empty;

  const mapped = useMemo(() => {
    const records = new Map<string, CatalogPlace>();
    for (const { catalog: p } of items) {
      if (!p || !passesCatalogFilters(p, filters)) continue;
      records.set(p.id, p);
    }
    return [...records.values()];
  }, [items, filters]);
  async function open(id: string) {
    selection.current?.abort();
    const request = new AbortController();
    selection.current = request;
    setPending(id);
    setFailed('');
    try {
      const place = await placeDetail(id, request.signal);
      if (!request.signal.aborted) setDetail(place);
    } catch {
      if (!request.signal.aborted) setFailed(id);
    } finally {
      if (!request.signal.aborted) setPending('');
    }
  }
  const close = useCallback(() => {
    selection.current?.abort();
    setDetail(undefined);
    setPending('');
  }, []);
  return {
    mapped,
    items: items.filter((item) => !item.catalog),
    goongId: (id: string) => items.find((item) => item.catalog?.id === id)?.id,
    error: state?.query === query && state.error,
    retry: () => retry((n) => n + 1),
    open,
    close,
    detail,
    pending,
    failed,
  };
}
