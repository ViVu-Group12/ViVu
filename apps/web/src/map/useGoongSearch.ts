import { useCallback, useEffect, useRef, useState } from 'react';
import { placeDetail, searchPlaces } from './goong';
import type { PlaceCategory, PlaceSuggestion, SelectedPlace } from './goong';

export function useGoongSearch(
  ready: boolean,
  initialQuery: string,
  getCenter: () => { lat: number; lng: number },
  resultCards = false,
  queryContext = 'default',
) {
  const [query, setQuery] = useState(initialQuery),
    [category, setCategory] = useState<PlaceCategory>('all');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]),
    [pois, setPois] = useState<SelectedPlace[]>([]);
  const [selected, setSelected] = useState<SelectedPlace | null>(null),
    [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const previousContext = useRef(queryContext);
  const previousInitialQuery = useRef(initialQuery);
  const selectedQuery = useRef(''),
    detailRequest = useRef<AbortController | null>(null);
  const searchRequest = useRef<AbortController | null>(null);
  const cancelSelection = useCallback(() => {
    detailRequest.current?.abort();
    setSelected(null);
    selectedQuery.current = '';
  }, []);
  const changeQuery = (value: string) => {
    cancelSelection();
    searchRequest.current?.abort();
    setSuggestions([]);
    setPois([]);
    setQuery(value);
  };
  const changeCategory = (value: PlaceCategory) => {
    cancelSelection();
    searchRequest.current?.abort();
    setSuggestions([]);
    setPois([]);
    setCategory(value);
    setRevision((current) => current + 1);
  };
  const refresh = () => {
    cancelSelection();
    searchRequest.current?.abort();
    setRevision((value) => value + 1);
  };
  useEffect(() => {
    const changedContext = previousContext.current !== queryContext;
    const receivedDestination = !previousInitialQuery.current && !!initialQuery && !query.trim();
    previousContext.current = queryContext;
    previousInitialQuery.current = initialQuery;
    if (!changedContext && !receivedDestination) return;
    cancelSelection();
    searchRequest.current?.abort();
    setQuery(initialQuery);
    setCategory('all');
  }, [queryContext, initialQuery, query, cancelSelection]);
  useEffect(() => {
    const controller = new AbortController();
    searchRequest.current = controller;
    setSuggestions([]);
    setPois([]);
    setStatus('');
    setBusy(false);
    if (!ready) detailRequest.current?.abort();
    if (
      !ready ||
      (category === 'all' && (query.trim().length < 2 || query === selectedQuery.current))
    )
      return;
    setBusy(true);
    setStatus('Searching places…');
    const timer = window.setTimeout(async () => {
      try {
        const items = await searchPlaces(query, category, getCenter(), controller.signal);
        if (controller.signal.aborted) return;
        if (category === 'all' && !resultCards) {
          setSuggestions(items);
          setStatus(items.length ? '' : 'No matching places. Try another name or area.');
        } else {
          const resolved: SelectedPlace[] = [];
          let failed = 0;
          for (const item of items) {
            try {
              const place = await placeDetail(item.id, controller.signal);
              if (controller.signal.aborted) return;
              resolved.push(place);
              setPois([...resolved]);
            } catch {
              if (controller.signal.aborted) return;
              failed++;
            }
          }
          setStatus(
            failed
              ? 'Some place details could not load. Search this area to retry.'
              : resolved.length
                ? ''
                : category === 'all'
                  ? 'No matching places. Try another name or area.'
                  : 'No matching places. Try another category or area.',
          );
        }
      } catch (error) {
        if (!controller.signal.aborted)
          setStatus(error instanceof Error ? error.message : 'Place search is unavailable.');
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [ready, query, category, revision, getCenter, resultCards, queryContext]);
  useEffect(
    () => () => {
      detailRequest.current?.abort();
    },
    [],
  );

  const resolve = async (item: PlaceSuggestion): Promise<SelectedPlace | null> => {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setStatus('Loading place…');
    try {
      const place = await placeDetail(item.id, controller.signal);
      if (controller.signal.aborted) return null;
      setSelected(place);
      setSuggestions([]);
      setStatus('');
      if (category === 'all') {
        selectedQuery.current = place.name;
        setQuery(place.name);
      }
      return place;
    } catch (error) {
      if (!controller.signal.aborted)
        setStatus(error instanceof Error ? error.message : 'Place details are unavailable.');
      return null;
    }
  };
  const selectResolved = useCallback((place: SelectedPlace) => {
    detailRequest.current?.abort();
    setSelected(place);
    setStatus('');
  }, []);
  const dismiss = () => {
    detailRequest.current?.abort();
    searchRequest.current?.abort();
    setSuggestions([]);
    setStatus('');
    setBusy(false);
  };
  return {
    query,
    category,
    suggestions,
    pois,
    selected,
    status,
    busy,
    changeQuery,
    changeCategory,
    refresh,
    resolve,
    selectResolved,
    dismiss,
  };
}
