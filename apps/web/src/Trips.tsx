import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ComponentProps } from 'react';
import { api, ApiFailure } from './api';
import type { PlacePoint } from './itinerary/types';
import { Itinerary } from './itinerary/Itinerary';
import { VietnamMapProvider } from './map/PersistentVietnamMap';
import type { TripMapSummary } from './trips/TripMapHeader';
import { CreateTripForm } from './trips/CreateTripForm';
import { parseTripDate } from './trips/dates';
import { tripDuration } from './trips/presentation';
import type { User } from './api';
import { PlannerHeader } from './trips/PlannerHeader';
import { MyTrips } from './trips/MyTrips';
import type { PlannerTrip } from './trips/types';
import { FeatureProvider } from './trips/FeatureNotice';
import { pageFromHash } from './trips/navigation';
import type { TravelerPage } from './trips/navigation';
import { Destinations, Explore, PlaceDetail } from './trips/Discovery';
import { TripAssistant } from './trips/TripAssistant';
import { Discovery as NaturalDiscovery } from './discovery/Discovery';
import { assistantChatKey, readAssistantChat } from './discovery/chatStorage';
import {
  emptySharedFilters,
  fromNaturalFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from './explore/sharedDiscoveryState';
import type { SearchItem, SearchResult } from '../../api/src/discovery/types';
import { TravelerHome } from './trips/Home';
import { Profile } from './trips/Profile';
import { designPlaces } from './trips/destinations';
import type { DesignPlace } from './trips/destinations';
import { readTripDraft, saveTripDraft, clearTripDraft } from './trips/draft';
import { AdminWorkspace } from './admin/AdminWorkspace';
import { AdminModeration } from './moderation/AdminModeration';
import type { TripMemberRecord, TripMemberRole } from './collaboration/api';
import './trips/navigation.css';
import './trips/explore-figma.css';

type Trip = PlannerTrip;
type Draft = {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  timezone: string;
};
const empty: Draft = {
  title: '',
  destination: '',
  startDate: '',
  endDate: '',
  timezone: 'Asia/Ho_Chi_Minh',
};
function TripsContent({
  onExpired,
  user,
  onLogout,
  signingOut,
  accountError,
  onEditName,
}: {
  onExpired: () => void;
  user?: User;
  onLogout?: () => void;
  signingOut?: boolean;
  accountError?: string;
  onEditName?: () => void;
}) {
  const [mapSummaries, setMapSummaries] = useState<Record<string, TripMapSummary>>({});
  const rememberSummary = useCallback((tripId: string, summary: TripMapSummary) => {
    setMapSummaries((current) =>
      JSON.stringify(current[tripId]) === JSON.stringify(summary)
        ? current
        : { ...current, [tripId]: summary },
    );
  }, []);
  const [page, setPage] = useState<TravelerPage>(() => pageFromHash(location.hash));
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<DesignPlace>(
    () => designPlaces.find((p) => p.id === location.hash.split('/')[1]) ?? designPlaces[0],
  );
  const [activitySuggestion, setActivitySuggestion] = useState<{
    id: number;
    title: string;
    point?: PlacePoint;
  }>();
  const [activeTripId, setActiveTripId] = useState(
    () => /^#(?:trip|explore)\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? '',
  );
  const [creating, setCreating] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<string | null>(
    () => /^#trip\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null,
  );
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [sharedFiltersState, setSharedFiltersState] = useState<{
    key: string | null;
    value: SharedDiscoveryFilters;
  }>(() => ({ key: null, value: emptySharedFilters() }));
  const [activeSource, setActiveSource] = useState<'catalog' | 'ai'>('catalog');
  const [aiResult, setAiResult] = useState<SearchResult | null>(null);
  const [aiFailedMessage, setAiFailedMessage] = useState('');
  const discoveryRevisionRef = useRef(0);
  const bumpDiscoveryRevision = useCallback(() => {
    discoveryRevisionRef.current += 1;
    return discoveryRevisionRef.current;
  }, []);
  const [recommendedFocus, setRecommendedFocus] = useState<{
    seq: number;
    place: SearchItem;
  } | null>(null);
  const suggestionSeqRef = useRef(0);
  const inPlannerMapView = Boolean(selectedTrip) || page === 'explore';
  const wasInPlannerMapView = useRef(inPlannerMapView);
  useEffect(() => {
    if (wasInPlannerMapView.current && !inPlannerMapView) {
      setAssistantOpen(false);
      bumpDiscoveryRevision();
      setSharedFiltersState({ key: '__left__', value: emptySharedFilters() });
      setActiveSource('catalog');
      setAiResult(null);
      setAiFailedMessage('');
      setRecommendedFocus(null);
    }
    wasInPlannerMapView.current = inPlannerMapView;
  }, [inPlannerMapView, bumpDiscoveryRevision]);
  const navigationGuard = useRef<{ tripId: string; canLeave: () => boolean } | null>(null);
  const registerNavigationGuard = useCallback(
    (tripId: string, canLeave: (() => boolean) | null) => {
      if (canLeave) navigationGuard.current = { tripId, canLeave };
      else if (navigationGuard.current?.tripId === tripId) navigationGuard.current = null;
    },
    [],
  );
  useEffect(() => {
    const changed = () => {
      const nextTrip = /^#trip\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null;
      const active = navigationGuard.current;
      if (active && nextTrip !== active.tripId && !active.canLeave()) {
        history.pushState(null, '', `#trip/${active.tripId}`);
        return;
      }
      setActivitySuggestion(undefined);
      setSelectedTrip(nextTrip);
      const nextActive = /^#(?:trip|explore)\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1];
      if (nextActive) setActiveTripId(nextActive);
      setPage(pageFromHash(location.hash));
      const nextPlace = designPlaces.find((p) => p.id === location.hash.split('/')[1]);
      if (nextPlace) setPlace(nextPlace);
    };
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  const request = useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      try {
        return await api<T>(path, init);
      } catch (error) {
        if (error instanceof ApiFailure && error.status === 401) onExpired();
        throw error;
      }
    },
    [onExpired],
  );

  const [trips, setTrips] = useState<Trip[]>([]),
    [joinedRoles, setJoinedRoles] = useState<Record<string, TripMemberRole>>({}),
    [draft, setDraft] = useState<Draft>(empty),
    [editing, setEditing] = useState<Trip | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState('');
  const [saving, setSaving] = useState(false),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [notice, setNotice] = useState('');
  const mutationPending = useRef(false);
  const activeTrip = trips.find((trip) => trip.id === activeTripId) ?? trips[0];
  const activeSummary = activeTrip ? mapSummaries[activeTrip.id] : undefined;
  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      type TripPage = { items: Trip[]; pageSize?: number; total?: number };
      const first = await request<TripPage>('/trips');
      const items = [...first.items];
      const pageSize = first.pageSize ?? 20;
      const pages = Math.ceil((first.total ?? items.length) / pageSize);
      for (let page = 2; page <= pages; page++) {
        const next = await request<TripPage>(`/trips?page=${page}&pageSize=${pageSize}`);
        items.push(...next.items);
        if (!next.items.length) break;
      }
      setTrips([...new Map(items.map((trip) => [trip.id, trip])).values()]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (mutationPending.current || busy) return;
    setError('');
    setNotice('');
    const fields: Record<string, string> = {};
    if (!draft.title.trim()) fields.title = 'Give your trip a name.';
    if (!draft.destination.trim()) fields.destination = 'Choose a destination.';
    const start = parseTripDate(draft.startDate),
      end = parseTripDate(draft.endDate);
    if (!start)
      fields.startDate = draft.startDate
        ? 'Choose a valid date between years 0001 and 9999.'
        : 'Choose a start date.';
    if (!end)
      fields.endDate = draft.endDate
        ? 'Choose a valid date between years 0001 and 9999.'
        : 'Choose an end date.';
    if (start && end && end < start)
      fields.endDate = 'End date must be on or after the start date.';
    if (start && end && (end.getTime() - start.getTime()) / 86400000 >= 365)
      fields.endDate = 'A trip can be at most 365 days.';
    try {
      const resolved = new Intl.DateTimeFormat('en', { timeZone: draft.timezone }).resolvedOptions()
        .timeZone;
      if (!draft.timezone || /^[+-]/.test(resolved)) throw new Error();
    } catch {
      fields.timezone = 'Choose a valid destination timezone.';
    }
    setFieldErrors(fields);
    if (Object.keys(fields).length) return;
    mutationPending.current = true;
    setSaving(true);
    try {
      if (editing) {
        await request(`/trips/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...draft, expectedVersion: editing.version }),
        });
        setMapSummaries((current) => {
          const next = { ...current };
          delete next[editing.id];
          return next;
        });
      } else {
        await request('/trips', { method: 'POST', body: JSON.stringify(draft) });
      }
      clearTripDraft(user?.id, editing?.id);
      setDraft(empty);
      setEditing(null);
      setCreating(false);
      await load();
      setNotice(
        editing
          ? 'Trip updated. Your itinerary is ready.'
          : 'Trip created. Open its itinerary to start planning.',
      );
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiFailure) setFieldErrors(e.fieldErrors);
    } finally {
      mutationPending.current = false;
      setSaving(false);
    }
  };
  const edit = (trip: Trip) => {
    if (mutationPending.current) return;
    setError('');
    setFieldErrors({});
    setNotice('');
    setEditing(trip);
    setCreating(true);
    setDraft(
      readTripDraft(user?.id, trip.id) ?? {
        title: trip.title,
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        timezone: trip.timezone,
      },
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const remove = async (trip: Trip) => {
    if (mutationPending.current) return;
    if (!confirm(`Delete “${trip.title}” and its planning data? This cannot be undone.`)) return;
    setError('');
    mutationPending.current = true;
    setSaving(true);
    try {
      await request(`/trips/${trip.id}`, {
        method: 'DELETE',
        headers: { 'X-Confirm-Delete': trip.id },
      });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      mutationPending.current = false;
      setSaving(false);
    }
  };
  const navigate = (next: TravelerPage, path = next as string) => {
    if (mutationPending.current) return;
    setPage(next);
    setSelectedTrip(null);
    history.pushState(null, '', next === 'trips' ? location.pathname : `#${path}`);
    setError('');
  };
  const newTrip = () => {
    setDraft(readTripDraft(user?.id) ?? empty);
    setEditing(null);
    setCreating(true);
    setPage('trips');
    history.pushState(null, '', location.pathname);
    setNotice('');
    setError('');
  };
  const useDiscoveryArea = (destination: string) => {
    if (mutationPending.current) return;
    const activeGuard = navigationGuard.current;
    if (
      selectedTrip &&
      activeGuard &&
      activeGuard.tripId === selectedTrip &&
      !activeGuard.canLeave()
    )
      return;
    newTrip();
    setDraft((current) => ({ ...current, destination }));
  };
  const details = (next: DesignPlace) => {
    setPlace(next);
    navigate('place', `place/${next.id}`);
  };
  const addPlace = (next: Pick<DesignPlace, 'title' | 'subtitle'>, point?: PlacePoint) => {
    if (!activeTrip) {
      newTrip();
      setDraft({ ...empty, destination: next.title });
      return;
    }
    setCreating(false);
    suggestionSeqRef.current += 1;
    setActivitySuggestion({ id: suggestionSeqRef.current, title: next.subtitle, point });
    history.pushState(null, '', `#trip/${activeTrip.id}`);
    setSelectedTrip(activeTrip.id);
  };
  const explore = () => navigate('explore');
  const showItinerary = () => {
    if (!activeTrip) {
      newTrip();
      return;
    }
    setActivitySuggestion(undefined);
    history.pushState(null, '', `#trip/${activeTrip.id}`);
    setSelectedTrip(activeTrip.id);
  };
  const openRecommendedFromItinerary = () => {
    if (!selectedTrip) return;
    const activeGuard = navigationGuard.current;
    if (activeGuard && activeGuard.tripId === selectedTrip && !activeGuard.canLeave()) return;
    setActivitySuggestion(undefined);
    setActiveTripId(selectedTrip);
    navigate('explore', `explore/${selectedTrip}`);
  };
  const selectedMetadata = trips.find((trip) => trip.id === selectedTrip);
  const back = () => {
    if (saving) return;
    navigate('trips');
    setCreating(false);
    setEditing(null);
    setDraft(empty);
    setError('');
    setFieldErrors({});
  };
  const open = (trip: Trip) => {
    setActivitySuggestion(undefined);
    setActiveTripId(trip.id);
    navigate('explore', `explore/${trip.id}`);
  };
  const selectedSummary = selectedTrip ? mapSummaries[selectedTrip] : undefined;
  const assistantScope = selectedTrip ?? (activeTripId || activeTrip?.id || 'explore');
  const assistantStorageKey = assistantChatKey(user?.id, assistantScope);
  const filterScopeKey = assistantStorageKey ?? `anon:${assistantScope}`;
  const sharedFilters =
    sharedFiltersState.key === filterScopeKey
      ? sharedFiltersState.value
      : (() => {
          const stored = readAssistantChat(assistantStorageKey)?.filters;
          return stored ? fromNaturalFilters(stored) : emptySharedFilters();
        })();
  const updateSharedFilters = (next: SharedDiscoveryFilters) => {
    setSharedFiltersState({ key: filterScopeKey, value: next });
  };
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);
  const assistantAnchor = selectedTrip
    ? (selectedSummary?.destination ?? selectedMetadata?.destination ?? '')
    : activeTrip?.id === activeTripId
      ? (activeSummary?.destination ?? activeTrip?.destination ?? '')
      : '';
  const assistantContext = selectedTrip
    ? `${selectedSummary?.title ?? selectedMetadata?.title ?? 'Your trip'} · Itinerary`
    : (() => {
        const title = activeSummary?.title ?? activeTrip?.title ?? 'Explore Vietnam';
        const days = activeSummary?.dayCount ?? (activeTrip ? tripDuration(activeTrip) : undefined);
        return days ? `${title} · ${days} Days` : title;
      })();

  const content = selectedTrip ? (
    <Itinerary
      key={selectedTrip}
      tripId={selectedTrip}
      hideAssistant
      assistantOpen={assistantOpen}
      onCloseAssistant={closeAssistant}
      initialSummary={
        mapSummaries[selectedTrip] ??
        (selectedMetadata
          ? {
              title: selectedMetadata.title,
              destination: selectedMetadata.destination,
              dayCount: tripDuration(selectedMetadata),
              timezone: selectedMetadata.timezone,
              activityCount: selectedMetadata.activityCount,
            }
          : undefined)
      }
      onSummaryChange={rememberSummary}
      suggestedId={activitySuggestion?.id}
      suggestedTitle={activitySuggestion?.title}
      suggestedPoint={activitySuggestion?.point}
      onNavigationGuard={registerNavigationGuard}
      onRecommended={() => {
        setActivitySuggestion(undefined);
        setActiveTripId(selectedTrip);
        navigate('explore', `explore/${selectedTrip}`);
      }}
      onExpired={onExpired}
      renderHeader={(onItineraryBack) => (
        <>
          <PlannerHeader
            user={user}
            trip={trips.find((trip) => trip.id === selectedTrip)}
            onPlanner={onItineraryBack}
            activePage="explore"
            onNavigate={(next) => {
              if (onItineraryBack() !== false) navigate(next);
            }}
            onOpen={() => {}}
            onLogout={onLogout}
            signingOut={signingOut}
          />
          {accountError && (
            <p role="alert" className="planner-error">
              {accountError}
            </p>
          )}
        </>
      )}
      onBack={() => {
        history.pushState(null, '', location.pathname);
        setSelectedTrip(null);
        setPage('trips');
        setCreating(false);
        setActivitySuggestion(undefined);
        void load();
      }}
    />
  ) : (
    <>
      <PlannerHeader
        user={user}
        trip={activeTrip}
        onPlanner={back}
        onNavigate={navigate}
        activePage={page}
        onOpen={open}
        onLogout={onLogout}
        signingOut={signingOut}
      />
      {accountError && (
        <p role="alert" className="planner-error">
          {accountError}
        </p>
      )}
      {page === 'home' ? (
        <TravelerHome
          onSearch={(value) => {
            setQuery(value);
            const targetScope = activeTripId || activeTrip?.id || 'explore';
            const targetKey = assistantChatKey(user?.id, targetScope) ?? `anon:${targetScope}`;
            setSharedFiltersState({
              key: targetKey,
              value: { ...emptySharedFilters(), q: value },
            });
            explore();
          }}
          onDetails={details}
          onDestinations={() => navigate('destinations')}
        />
      ) : page === 'destinations' ? (
        <Destinations
          onDetails={details}
          onExplore={explore}
          onItinerary={showItinerary}
          onAdd={addPlace}
          initialQuery={query}
        />
      ) : page === 'explore' ? (
        <Explore
          hideAssistant
          onDetails={details}
          onExplore={explore}
          onItinerary={showItinerary}
          onAdd={addPlace}
          queryContext={activeTrip?.id ?? 'explore'}
          tripTitle={activeSummary?.title ?? activeTrip?.title}
          tripTimezone={activeSummary?.timezone ?? activeTrip?.timezone}
          activityCount={
            activeTrip
              ? (mapSummaries[activeTrip.id]?.activityCount ?? activeTrip.activityCount)
              : undefined
          }
          tripDestination={activeSummary?.destination ?? activeTrip?.destination}
          tripDays={activeSummary?.dayCount ?? (activeTrip ? tripDuration(activeTrip) : undefined)}
          initialQuery={query}
          onAddPlace={(next) =>
            addPlace(
              { title: next.name, subtitle: next.name },
              next.lat != null && next.lng != null ? { lat: next.lat, lng: next.lng } : undefined,
            )
          }
          discoveryAnchor={activeTrip?.id === activeTripId ? activeTrip?.destination : undefined}
          onUseDiscoveryArea={useDiscoveryArea}
          sharedFilters={sharedFilters}
          onSharedFiltersChange={(next) => {
            bumpDiscoveryRevision();
            updateSharedFilters(next);
            setAiFailedMessage('');
            setActiveSource('catalog');
          }}
          activeSource={activeSource}
          aiResult={aiResult}
          aiFailedMessage={aiFailedMessage}
          stateRevisionRef={discoveryRevisionRef}
          onBumpRevision={bumpDiscoveryRevision}
          selectedAssistantPlace={recommendedFocus}
        />
      ) : page === 'place' ? (
        <PlaceDetail place={place} onExplore={explore} onAdd={addPlace} onDetails={details} />
      ) : page === 'admin' ? (
        <AdminWorkspace
          isAdmin={user?.role === 'ADMIN'}
          onExpired={onExpired}
          renderModerationPanel={(active) => (
            <AdminModeration
              isAdmin={user?.role === 'ADMIN'}
              onExpired={onExpired}
              embedded
              active={active}
            />
          )}
        />
      ) : page === 'profile' ? (
        <Profile
          user={user}
          tripCount={trips.length}
          onTrips={back}
          onLogout={onLogout}
          signingOut={signingOut}
          onEditName={onEditName}
          onExpired={onExpired}
        />
      ) : creating ? (
        <main className="planner-page create-group-page">
          <button className="planner-back" onClick={back} disabled={saving}>
            ← Back to My Trips
          </button>
          <div className="planner-page-heading">
            <div className="create-group-title">
              <h1>{editing ? 'Edit Travel Group' : 'Create Travel Group'}</h1>
              <span className="planner-chip">Details · Invite · Import Plan</span>
            </div>
            <button
              className="planner-secondary"
              disabled={saving || busy}
              onClick={() => {
                if (!user) {
                  setError('Sign in to save your draft.');
                  return;
                }
                try {
                  saveTripDraft(user.id, draft, editing?.id);
                  back();
                  setNotice(
                    `Draft saved in this browser session. Choose ${editing ? 'Edit this trip' : 'Plan New Trip'} to continue.`,
                  );
                } catch {
                  setError(
                    'Draft could not be saved in this browser. Your details are still here.',
                  );
                }
              }}
            >
              Save Draft
            </button>
          </div>
          <CreateTripForm
            key={editing?.id ?? 'new'}
            user={user}
            trips={trips}
            draft={draft}
            editing={!!editing}
            busy={busy}
            saving={saving}
            error={error}
            fieldErrors={fieldErrors}
            onChange={(value) => {
              setDraft(value);
              setFieldErrors({});
              setError('');
              setNotice('');
            }}
            onSubmit={(event) => void submit(event)}
            onCancel={back}
          />
        </main>
      ) : (
        <MyTrips
          user={user}
          trips={trips.map((trip) =>
            trip.role || !joinedRoles[trip.id] ? trip : { ...trip, role: joinedRoles[trip.id] },
          )}
          busy={busy}
          saving={saving}
          error={error}
          notice={notice}
          onNew={newTrip}
          onOpen={open}
          onEdit={edit}
          onDelete={(trip) => void remove(trip)}
          onRefresh={() => void load()}
          onJoined={async (member: TripMemberRecord) => {
            setJoinedRoles((prev) => ({ ...prev, [member.tripId]: member.role }));
            await load();
          }}
          onExpired={onExpired}
        />
      )}
    </>
  );

  return (
    <>
      {content}
      {inPlannerMapView && (
        <TripAssistant
          open={assistantOpen}
          onOpenChange={setAssistantOpen}
          context={assistantContext}
        >
          <NaturalDiscovery
            key={assistantStorageKey ?? assistantScope}
            storageKey={assistantStorageKey}
            compactFilters
            anchor={assistantAnchor}
            initialQuestion={query}
            onUseArea={useDiscoveryArea}
            onExpired={onExpired}
            sharedFilters={toNaturalFilters(sharedFilters)}
            onSharedFiltersChange={(next, options) => {
              updateSharedFilters(fromNaturalFilters(next));
              if (!options?.fromAi) setAiFailedMessage('');
            }}
            onAiResult={(result, meta) => {
              updateSharedFilters(fromNaturalFilters(meta.filters));
              if (meta.failed) {
                setAiFailedMessage(meta.errorMessage || 'Discovery request failed.');
                setAiResult(result);
                setActiveSource('ai');
              } else if (result) {
                setAiFailedMessage('');
                setAiResult(result);
                setActiveSource('ai');
              } else {
                setAiFailedMessage('');
                setAiResult(null);
                setActiveSource('catalog');
              }
            }}
            stateRevisionRef={discoveryRevisionRef}
            onBumpRevision={bumpDiscoveryRevision}
            placeActionLabel={selectedTrip ? 'Add to itinerary' : 'View in Recommended'}
            onSelectPlace={(selectedPlace) => {
              if (selectedTrip) {
                suggestionSeqRef.current += 1;
                setActivitySuggestion({
                  id: suggestionSeqRef.current,
                  title: selectedPlace.name,
                  point: selectedPlace.point,
                });
                if (typeof window !== 'undefined' && window.innerWidth < 1280) {
                  setAssistantOpen(false);
                }
              } else {
                suggestionSeqRef.current += 1;
                setRecommendedFocus({ seq: suggestionSeqRef.current, place: selectedPlace });
              }
            }}
            onOpenRecommended={selectedTrip ? openRecommendedFromItinerary : undefined}
          />
        </TripAssistant>
      )}
    </>
  );
}

export function Trips(props: ComponentProps<typeof TripsContent>) {
  return (
    <FeatureProvider>
      <VietnamMapProvider>
        <TripsContent {...props} />
      </VietnamMapProvider>
    </FeatureProvider>
  );
}
