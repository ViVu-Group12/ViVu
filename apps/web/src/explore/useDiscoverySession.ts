import { useCallback, useEffect, useRef, useState } from 'react';
import type { SearchResult } from '../../../api/src/discovery/types';
import {
  emptySharedFilters,
  fromNaturalFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from './sharedDiscoveryState';

type Search = {
  filters: SharedDiscoveryFilters;
  result?: SearchResult;
  error?: string;
};
type Session = {
  key: string;
  current: Search;
  linked?: boolean;
  edited?: boolean;
  openList: number;
};

function initial(key: string, q = ''): Session {
  return { key, current: { filters: { ...emptySharedFilters(), q } }, openList: 0 };
}

export function useDiscoverySession(key: string, initialQuery = '') {
  const [session, setSession] = useState(() => initial(key, initialQuery));
  const revision = useRef(0);
  const bump = useCallback(() => ++revision.current, []);
  useEffect(() => {
    bump();
    setSession((old) =>
      old.key === key && (old.edited || old.linked || old.current.filters.q || !initialQuery)
        ? old
        : initial(key, initialQuery),
    );
  }, [key, bump, initialQuery]);
  const { current, linked, openList } = session.key === key ? session : initial(key, initialQuery);
  const { filters, result, error } = current;
  const activeSource: 'ai' | 'catalog' = result || error ? 'ai' : 'catalog';

  function show(reply: SearchResult) {
    const seq = bump();
    setSession({
      key,
      linked: true,
      openList: seq,
      current: { filters: fromNaturalFilters(reply.interpretedFilters), result: reply },
    });
  }

  function edit(filters: SharedDiscoveryFilters) {
    if (linked) bump();
    setSession((old) => ({ ...old, edited: true, current: { filters } }));
  }

  function followUp(
    reply: SearchResult | null,
    meta: { failed?: boolean; errorMessage?: string; released?: string[] },
  ) {
    if (!linked) return;
    if (!reply && !meta.failed) {
      setSession((old) => ({ ...old, linked: false }));
      return;
    }
    if (meta.failed) {
      setSession((old) => ({
        ...old,
        current: { filters, error: meta.errorMessage || 'Discovery request failed.' },
      }));
    } else if (
      reply &&
      filters.excludedAllergens.every(
        (value) =>
          reply.interpretedFilters.excludedAllergens?.includes(value) ||
          meta.released?.includes(value),
      )
    )
      show(reply);
  }

  return {
    openList,
    startSearch(q: string) {
      bump();
      setSession({ ...initial(key, q), edited: true });
    },
    assistant: {
      sharedFilters: linked ? toNaturalFilters(filters) : undefined,
      inheritedExclusions: filters.excludedAllergens,
      onAiResult: followUp,
      stateRevisionRef: revision,
      onBumpRevision: bump,
      onOpenRecommended: show,
    },
    panel: {
      sharedFilters: filters,
      onSharedFiltersChange: edit,
      activeSource,
      aiResult: result ?? null,
      aiFailedMessage: error ?? '',
    },
  };
}
