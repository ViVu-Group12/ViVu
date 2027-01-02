import {
  catalogParameters,
  passesCatalogFilters,
  emptySharedFilters,
  type SharedDiscoveryFilters,
} from '../explore/sharedDiscoveryState';
import { useCallback, useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiFailure } from '../api';
import { isCatalogPlace, type CatalogPlace } from '../explore/catalogPlace';
import { categories, placeDetail, searchPlaces } from './goong';
import type { PlaceCategory, PlaceSuggestion, SelectedPlace } from './goong';

/** One card per catalog UUID. goongId is set when Goong also returned this confirmed place. */
export type ExplorePlace = { place: CatalogPlace; goongId?: string };
type CatalogResults = { items: CatalogPlace[]; firstPage: number; page: number; total: number };

const catalogPageSize = 10;
const noCatalog: CatalogResults = { items: [], firstPage: 0, page: 0, total: 0 };

async function loadCatalog(parameters: string, page: number, signal: AbortSignal) {
  const params = new URLSearchParams(parameters);
  params.set('page', String(page));
  params.set('pageSize', String(catalogPageSize));
  const data = await api<{ items?: unknown; total?: unknown }>(`/v1/discovery/records?${params}`, {
    signal,
  });
  if (!Array.isArray(data?.items) || typeof data.total !== 'number')
    throw new Error('Invalid catalog response.');
  return { items: (data.items as unknown[]).filter(isCatalogPlace), total: data.total };
}

function catalogError(error: unknown) {
  const status = error instanceof ApiFailure ? error.status : 0;
  if (status === 401) return 'Sign in to search places. Your session may have expired.';
  if (status === 429) return 'Place search limit reached. Please try again shortly.';
  return 'Catalog search is unavailable. Please try again.';
}

// The catalog never waits for map tiles or Goong, and its pages never depend on Goong results.
function useCatalogSearch(enabled: boolean, parameters: string) {
  const [results, setResults] = useState(noCatalog);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [revision, setRevision] = useState(0);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(
    async (page: number, signal: AbortSignal) => {
      setBusy(true);
      setError('');
      try {
        const next = await loadCatalog(parameters, page, signal);
        if (signal.aborted) return;
        setResults((current) =>
          page === 1
            ? { items: next.items, firstPage: next.items.length, page, total: next.total }
            : { ...current, items: [...current.items, ...next.items], page, total: next.total },
        );
      } catch (failure) {
        if (!signal.aborted) setError(catalogError(failure));
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    },
    [parameters],
  );
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    setResults(noCatalog);
    setError('');
    setBusy(enabled);
    if (!enabled) return;
    const timer = window.setTimeout(() => void load(1, controller.signal), 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, load, revision]);
  const loadMore = () => {
    const signal = request.current?.signal;
    if (signal && !signal.aborted && !busy) void load(results.page + 1, signal);
  };
  return {
    ...results,
    busy,
    error,
    // Counted in pages, so a page holding only known places cannot stop further loading.
    hasMore: results.page > 0 && results.page * catalogPageSize < results.total,
    loadMore,
    retry: () => (results.page ? loadMore() : setRevision((value) => value + 1)),
  };
}

export function useGoongSearch(
  ready: boolean,
  initialQuery: string,
  getCenter: () => { lat: number; lng: number },
  resultCards = false,
  queryContext = 'default',
  /** Compact Explore: search the ViVu catalog first and use Goong only as a supplement. */
  explore = false,
  catalogEnabled = false,
  filters?: SharedDiscoveryFilters,
) {
  const [localQuery, setQuery] = useState(initialQuery),
    [localCategory, setCategory] = useState<PlaceCategory>('all');
  const query = localQuery;
  const sharedQuery = filters?.q;
  useLayoutEffect(() => {
    if (sharedQuery !== undefined) setQuery(sharedQuery);
  }, [sharedQuery]);
  const category = filters
    ? (categories.find(
        ([, , key]) => filters.kinds.length === 1 && filters.kinds[0] === key,
      )?.[0] ?? 'all')
    : localCategory;
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]),
    [pois, setPois] = useState<SelectedPlace[]>([]),
    [mapped, setMapped] = useState<ExplorePlace[]>([]);
  const [selected, setSelected] = useState<SelectedPlace | null>(null),
    [status, setStatus] = useState(''),
    [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const previousContext = useRef(queryContext);
  const previousInitialQuery = useRef(initialQuery);
  const selectedQuery = useRef(''),
    detailRequest = useRef<AbortController | null>(null);
  const searchRequest = useRef<AbortController | null>(null);
  const kind = categories.find(([value]) => value === category)?.[2];
  const activeFilters = useMemo(
    () => filters ?? { ...emptySharedFilters(), q: query, kinds: kind ? [kind] : [] },
    [filters, kind, query],
  );
  const catalog = useCatalogSearch(
    explore && catalogEnabled,
    catalogParameters(activeFilters).toString(),
  );
  const queryLength = query.trim().length;
  // Explore accepts longer catalog queries than Goong does, so Goong is skipped for those.
  const searchable = explore
    ? queryLength
      ? queryLength >= 2 && queryLength <= 120
      : category !== 'all'
    : category !== 'all' || queryLength >= 2;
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
    setMapped([]);
    setQuery(value);
  };
  const changeCategory = (value: PlaceCategory) => {
    cancelSelection();
    searchRequest.current?.abort();
    setSuggestions([]);
    setPois([]);
    setMapped([]);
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
    if (sharedQuery !== undefined || (!changedContext && !receivedDestination)) return;
    cancelSelection();
    searchRequest.current?.abort();
    setQuery(initialQuery);
    setCategory('all');
  }, [queryContext, initialQuery, query, cancelSelection, sharedQuery]);
  useEffect(() => {
    const controller = new AbortController();
    searchRequest.current = controller;
    setSuggestions([]);
    setPois([]);
    setMapped([]);
    setStatus('');
    setFailed(false);
    setBusy(false);
    if (!ready) detailRequest.current?.abort();
    if (!ready || !searchable || (category === 'all' && query === selectedQuery.current)) return;
    setBusy(true);
    setStatus('Searching Goong…');
    const timer = window.setTimeout(async () => {
      try {
        const items = explore
          ? await searchPlaces(query, category, getCenter(), controller.signal, true)
          : await searchPlaces(query, category, getCenter(), controller.signal);
        if (controller.signal.aborted) return;
        if (category === 'all' && !resultCards) {
          setSuggestions(items);
          setStatus(items.length ? '' : 'No matching places. Try another name or area.');
        } else {
          // A confirmed catalog match needs no Goong detail. One that fails the selected kind, or
          // is malformed, is withheld instead of being shown as an unknown Goong place.
          const unmapped = explore ? items.filter((item) => item.catalog === undefined) : items;
          const matches = explore
            ? items.flatMap(({ id, catalog: place }) =>
                isCatalogPlace(place) && passesCatalogFilters(place, activeFilters)
                  ? [{ place, goongId: id }]
                  : [],
              )
            : [];
          setMapped(matches);
          const resolved: SelectedPlace[] = [];
          let missing = 0;
          for (const item of unmapped) {
            try {
              const place = await placeDetail(item.id, controller.signal);
              if (controller.signal.aborted) return;
              resolved.push(place);
              setPois([...resolved]);
            } catch {
              if (controller.signal.aborted) return;
              missing++;
            }
          }
          setFailed(missing > 0);
          setStatus(
            missing
              ? 'Some place details could not load. Search this area to retry.'
              : resolved.length || matches.length
                ? ''
                : explore
                  ? 'No additional Goong suggestions.'
                  : category === 'all'
                    ? 'No matching places. Try another name or area.'
                    : 'No matching places. Try another category or area.',
          );
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setFailed(true);
          setStatus(error instanceof Error ? error.message : 'Place search is unavailable.');
        }
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    ready,
    query,
    category,
    activeFilters,
    searchable,
    revision,
    getCenter,
    resultCards,
    queryContext,
    explore,
  ]);
  useEffect(
    () => () => {
      detailRequest.current?.abort();
    },
    [],
  );
  const { items: catalogItems, firstPage } = catalog;
  // A place found through Goong keeps its position when its own catalog page arrives later.
  const places = useMemo(() => {
    const goongIds = new Map(mapped.map((match) => [match.place.id, match.goongId] as const));
    const merged = new Map<string, ExplorePlace>();
    for (const place of [
      ...catalogItems.slice(0, firstPage),
      ...mapped.map((match) => match.place),
      ...catalogItems.slice(firstPage),
    ])
      if (!merged.has(place.id)) merged.set(place.id, { place, goongId: goongIds.get(place.id) });
    return [...merged.values()];
  }, [catalogItems, firstPage, mapped]);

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
  const selectResolved = useCallback((place: SelectedPlace | null) => {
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
    places,
    catalog,
    selected,
    status,
    failed,
    busy,
    searchable,
    changeQuery,
    changeCategory,
    refresh,
    resolve,
    selectResolved,
    dismiss,
  };
}
