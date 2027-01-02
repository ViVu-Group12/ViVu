import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ComponentProps } from 'react';
import { api, ApiFailure } from './api';
import type { PlacePoint } from './itinerary/types';
import { Itinerary } from './itinerary/Itinerary';
import { VietnamMapProvider } from './map/PersistentVietnamMap';
import type { TripMapSummary } from './trips/TripMapHeader';
import type { TripDraft as Draft } from './trips/CreateTripForm';
import { CreateTripForm } from './trips/CreateTripForm';
import { parseTripDate } from './trips/dates';
import { tripDuration } from './trips/presentation';
import type { User } from './api';
import { PlannerHeader } from './trips/PlannerHeader';
import { MyTrips } from './trips/MyTrips';
import { TripChooserDialog } from './trips/TripChooserDialog';
import type { PlannerTrip } from './trips/types';
import { FeatureProvider } from './trips/FeatureNotice';
import { pageFromHash } from './trips/navigation';
import type { TravelerPage } from './trips/navigation';
import { Destinations, Explore, PlaceDetail } from './trips/Discovery';
import { TripAssistant } from './trips/TripAssistant';
import { Discovery as NaturalDiscovery } from './discovery/Discovery';
import { assistantChatKey } from './discovery/chatStorage';
import { useDiscoverySession } from './explore/useDiscoverySession';
import { TravelerHome } from './trips/Home';
import { Profile } from './trips/Profile';
import { designPlaces } from './trips/destinations';
import type { DesignPlace } from './trips/destinations';
import { readTripDraft, saveTripDraft, clearTripDraft } from './trips/draft';
import { AdminWorkspace } from './admin/AdminWorkspace';
import { ProviderWorkspace } from './providers/ProviderWorkspace';
import type { TripMemberRecord, TripMemberRole } from './collaboration/api';
import { TripGroupPage } from './collaboration/TripGroupPage';
import './trips/navigation.css';
import './trips/explore-figma.css';

type Trip = PlannerTrip;
type PendingTripAction =
  | { type: 'itinerary' }
  | { type: 'addPlace'; place: Pick<DesignPlace, 'title' | 'subtitle'>; point?: PlacePoint };
function tripDetails({ title, destination, startDate, endDate, timezone }: Trip): Draft {
  return { title, destination, startDate, endDate, timezone };
}

const empty: Draft = {
  title: '',
  destination: '',
  startDate: '',
  endDate: '',
  timezone: 'Asia/Ho_Chi_Minh',
};
function TripsContent({
  onExpired,
  onRefreshUser,
  user,
  onLogout,
  signingOut,
  accountError,
  onEditName,
}: {
  onExpired: () => void;
  onRefreshUser?: () => Promise<void> | void;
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
  const [selectedDays, setSelectedDays] = useState<Record<string, string>>({});
  const rememberSelectedDay = useCallback((tripId: string, dayId: string) => {
    setSelectedDays((current) =>
      current[tripId] === dayId ? current : { ...current, [tripId]: dayId },
    );
  }, []);
  const [page, setPage] = useState<TravelerPage>(() => pageFromHash(location.hash));
  const [query, setQuery] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [place, setPlace] = useState<DesignPlace>(
    () => designPlaces.find((p) => p.id === location.hash.split('/')[1]) ?? designPlaces[0],
  );
  const [activitySuggestion, setActivitySuggestion] = useState<{
    id: number;
    title: string;
    point?: PlacePoint;
  }>();
  const [activeTripId, setActiveTripId] = useState(
    () => /^#(?:trip|explore|group)\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? '',
  );
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Trip | null>(null);
  const [pendingTripAction, setPendingTripAction] = useState<PendingTripAction | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<string | null>(
    () => /^#trip\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null,
  );
  const [groupTripId, setGroupTripId] = useState<string | null>(
    () => /^#group\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null,
  );
  const [groupBackTo, setGroupBackTo] = useState<'trips' | 'trip'>('trips');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const assistantSection = selectedTrip ? 'explore' : groupTripId ? 'group' : page;
  useEffect(() => {
    setAssistantOpen(false);
  }, [assistantSection]);
  const suggestionSeqRef = useRef(0);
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
      const nextGroup = /^#group\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null;
      const active = navigationGuard.current;
      if (active && nextTrip !== active.tripId && !active.canLeave()) {
        history.pushState(null, '', `#trip/${active.tripId}`);
        return;
      }
      setActivitySuggestion(undefined);
      setPendingTripAction(null);
      setSelectedTrip(nextTrip);
      if (nextGroup) {
        setCreating(false);
        setEditing(null);
      }
      setGroupTripId(nextGroup);
      const nextActive = /^#(?:trip|explore|group)\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1];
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
    [busy, setBusy] = useState(true),
    [error, setError] = useState('');
  const [saving, setSaving] = useState(false),
    [loadingEdit, setLoadingEdit] = useState(false),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [notice, setNotice] = useState('');
  const [editStatus, setEditStatus] = useState<'current' | 'stale' | 'review'>('current');
  const mutationPending = useRef(false);
  const activeTrip = trips.find((trip) => trip.id === activeTripId);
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
  const inItinerary = Boolean(selectedTrip);
  const inGroup = Boolean(groupTripId);
  const initialLoad = useRef(true);
  useEffect(() => {
    if (initialLoad.current || !inItinerary) void load();
    initialLoad.current = false;
  }, [load, inItinerary]);
  const prevInGroup = useRef(inGroup);
  useEffect(() => {
    if (prevInGroup.current && !inGroup) void load();
    prevInGroup.current = inGroup;
  }, [load, inGroup]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (mutationPending.current || busy || loadingEdit || (editing && editStatus === 'stale'))
      return;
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
      setEditStatus('current');
      setCreating(false);
      await load();
      setNotice(
        editing
          ? 'Trip updated. Your itinerary is ready.'
          : 'Trip created. Choose Manage Group on your trip card to invite members and track shared expenses.',
      );
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiFailure) {
        setFieldErrors(e.fieldErrors);
        if (editing && e.status === 409 && e.code === 'STALE_TRIP_VERSION') setEditStatus('stale');
      }
    } finally {
      mutationPending.current = false;
      setSaving(false);
    }
  };
  const edit = async (trip: Trip, reviewing = false) => {
    if (mutationPending.current || busy || loadingEdit) return;
    mutationPending.current = true;
    setLoadingEdit(true);
    setError('');
    setNotice('');
    setFieldErrors({});
    try {
      const latest = await request<Trip>(`/trips/${trip.id}`, { cache: 'no-store' });
      setTrips((current) =>
        current.map((item) => (item.id === latest.id ? { ...item, ...latest } : item)),
      );
      const next = tripDetails(latest);
      if (reviewing) {
        // Keep the owner's edits, but adopt concurrent changes to untouched fields.
        for (const key of Object.keys(next) as (keyof Draft)[]) {
          if (draft[key] !== trip[key]) next[key] = draft[key];
        }
        setDraft(next);
        setEditStatus('review');
      } else {
        const saved = readTripDraft(user?.id, trip.id);
        setDraft(saved?.draft ?? next);
        setEditStatus(saved && saved.version !== latest.version ? 'review' : 'current');
        setCreating(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setEditing(latest);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      mutationPending.current = false;
      setLoadingEdit(false);
    }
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
      setActiveTripId((current) => (current === trip.id ? '' : current));
      setMapSummaries((current) => {
        const next = { ...current };
        delete next[trip.id];
        return next;
      });
      setSelectedDays((current) => {
        const next = { ...current };
        delete next[trip.id];
        return next;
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
    setCatalogSearch('');
    setPendingTripAction(null);
    setPage(next);
    setSelectedTrip(null);
    setGroupTripId(null);
    history.pushState(null, '', next === 'trips' ? location.pathname : `#${path}`);
    setError('');
  };
  const openGroup = (tripOrId: Trip | string, from: 'trips' | 'trip' = 'trips') => {
    if (mutationPending.current) return;
    const id = typeof tripOrId === 'string' ? tripOrId : tripOrId.id;
    setActivitySuggestion(undefined);
    setPendingTripAction(null);
    setCatalogSearch('');
    setCreating(false);
    setEditing(null);
    setEditStatus('current');
    setDraft(empty);
    setFieldErrors({});
    setError('');
    setNotice('');
    setSelectedTrip(null);
    setActiveTripId(id);
    setGroupBackTo(from);
    setGroupTripId(id);
    setPage('trips');
    history.pushState(null, '', `#group/${id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const newTrip = () => {
    setPendingTripAction(null);
    setDraft(readTripDraft(user?.id)?.draft ?? empty);
    setEditing(null);
    setEditStatus('current');
    setCreating(true);
    setGroupTripId(null);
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
    setAssistantOpen(false);
    newTrip();
    setDraft((current) => ({ ...current, destination }));
  };
  const details = (next: DesignPlace) => {
    setPlace(next);
    navigate('place', `place/${next.id}`);
  };
  const applyTripAction = (trip: Trip, action: PendingTripAction) => {
    setPendingTripAction(null);
    setActiveTripId(trip.id);
    setCreating(false);
    if (action.type === 'addPlace') {
      suggestionSeqRef.current += 1;
      setActivitySuggestion({
        id: suggestionSeqRef.current,
        title: action.place.subtitle,
        point: action.point,
      });
    } else {
      setActivitySuggestion(undefined);
    }
    history.pushState(null, '', `#trip/${trip.id}`);
    setSelectedTrip(trip.id);
  };
  const resolveTripAction = (action: PendingTripAction) => {
    if (activeTrip) {
      applyTripAction(activeTrip, action);
      return;
    }
    if (trips.length === 1) {
      applyTripAction(trips[0], action);
      return;
    }
    if (trips.length === 0) {
      newTrip();
      if (action.type === 'addPlace') {
        setDraft((current) => ({ ...current, destination: action.place.title }));
      }
      return;
    }
    setPendingTripAction(action);
  };
  const addPlace = (next: Pick<DesignPlace, 'title' | 'subtitle'>, point?: PlacePoint) => {
    resolveTripAction({ type: 'addPlace', place: next, point });
  };
  const explore = () => navigate('explore');
  const showItinerary = () => {
    resolveTripAction({ type: 'itinerary' });
  };
  const planNewFromChooser = () => {
    const action = pendingTripAction;
    newTrip();
    if (action?.type === 'addPlace') {
      setDraft((current) => ({ ...current, destination: action.place.title }));
    }
  };
  const openRecommendedFromItinerary = () => {
    if (!selectedTrip) return;
    const activeGuard = navigationGuard.current;
    if (activeGuard && activeGuard.tripId === selectedTrip && !activeGuard.canLeave()) return;
    setActivitySuggestion(undefined);
    setActiveTripId(selectedTrip);
    navigate('explore', `explore/${selectedTrip}`);
    return true;
  };
  const selectedMetadata = trips.find((trip) => trip.id === selectedTrip);
  const back = () => {
    if (saving || mutationPending.current) return;
    navigate('trips');
    setCreating(false);
    setGroupTripId(null);
    setEditing(null);
    setEditStatus('current');
    setDraft(empty);
    setError('');
    setFieldErrors({});
  };
  const open = (trip: Trip) => {
    setActivitySuggestion(undefined);
    setActiveTripId(trip.id);
    navigate('explore', `explore/${trip.id}`);
  };
  const mergedTrips = trips.map((trip) =>
    trip.role || !joinedRoles[trip.id] ? trip : { ...trip, role: joinedRoles[trip.id] },
  );
  const editingHasUnsavedChanges =
    !!editing &&
    (Object.keys(empty) as (keyof Draft)[]).some((key) => draft[key] !== tripDetails(editing)[key]);
  const openGroupFromPlanner = (trip: Trip) => {
    if (
      editingHasUnsavedChanges &&
      !window.confirm(
        'You have unsaved changes to this trip. Leave without saving to open Group & Expenses?',
      )
    )
      return;
    openGroup(trip, 'trips');
  };
  const selectedSummary = selectedTrip ? mapSummaries[selectedTrip] : undefined;
  const assistantScope = selectedTrip ?? (activeTripId || 'explore');
  const assistantStorageKey = assistantChatKey(user?.id, assistantScope);
  const filterScopeKey = assistantStorageKey ?? `anon:${assistantScope}`;
  const discovery = useDiscoverySession(filterScopeKey);
  const onSuggestionApplied = useCallback(() => {
    if (window.innerWidth < 1280) setAssistantOpen(false);
  }, []);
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
      onSuggestionApplied={onSuggestionApplied}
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
      initialDayId={selectedDays[selectedTrip]}
      onDayChange={rememberSelectedDay}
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
            onGroup={(trip) => {
              if (onItineraryBack() !== false) openGroup(trip, 'trip');
            }}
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
        setGroupTripId(null);
        setPage('trips');
        setCreating(false);
        setActivitySuggestion(undefined);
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
        onGroup={openGroupFromPlanner}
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
            discovery.startSearch(value);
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
          onExpired={onExpired}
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
          initialQuery={catalogSearch || query}
          openCatalog={!!catalogSearch}
          onAddPlace={(next) =>
            addPlace(
              { title: next.name, subtitle: next.name },
              next.lat != null && next.lng != null ? { lat: next.lat, lng: next.lng } : undefined,
            )
          }
          discoveryAnchor={activeTrip?.destination}
          onUseDiscoveryArea={useDiscoveryArea}
          discoverySession={discovery}
        />
      ) : page === 'place' ? (
        <PlaceDetail
          onExpired={onExpired}
          place={place}
          onExplore={(search) => {
            explore();
            if (search) {
              discovery.startSearch(search);
              setCatalogSearch(search);
            }
          }}
          onAdd={addPlace}
          onDetails={details}
        />
      ) : page === 'admin' ? (
        <AdminWorkspace isAdmin={user?.role === 'ADMIN'} onExpired={onExpired} />
      ) : page === 'provider' ? (
        <ProviderWorkspace user={user} onExpired={onExpired} onRefreshUser={onRefreshUser} />
      ) : page === 'profile' ? (
        <Profile
          user={user}
          tripCount={trips.length}
          onTrips={back}
          onProvider={() => navigate('provider')}
          onAdmin={() => navigate('admin')}
          onLogout={onLogout}
          signingOut={signingOut}
          onEditName={onEditName}
        />
      ) : creating ? (
        <main className="planner-page create-group-page">
          <button className="planner-back" onClick={back} disabled={saving || busy || loadingEdit}>
            ← Back to My Trips
          </button>
          <div className="planner-page-heading">
            <div className="create-group-title">
              <h1>{editing ? 'Edit Travel Group' : 'Create Travel Group'}</h1>
              <span className="planner-chip">Details · Invite · Import Plan</span>
            </div>
            <button
              className="planner-secondary"
              disabled={saving || busy || loadingEdit}
              onClick={() => {
                if (!user) {
                  setError('Sign in to save your draft.');
                  return;
                }
                try {
                  saveTripDraft(
                    user.id,
                    draft,
                    editing?.id,
                    editStatus === 'current' ? editing?.version : undefined,
                  );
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
          {notice && (
            <p className="planner-notice" role="status">
              {notice}
            </p>
          )}
          <CreateTripForm
            key={editing?.id ?? 'new'}
            user={user}
            trips={trips}
            draft={draft}
            editing={!!editing}
            budget={editing?.budget}
            onRefreshTrip={
              editing && editStatus === 'stale' ? () => void edit(editing, true) : undefined
            }
            latest={editing && editStatus === 'review' ? editing : undefined}
            busy={busy || loadingEdit}
            saving={saving}
            error={error}
            fieldErrors={fieldErrors}
            onChange={(value) => {
              setDraft(value);
              setFieldErrors({});
              if (editStatus !== 'stale') setError('');
              setNotice('');
            }}
            onOpenAssistant={() => setAssistantOpen(true)}
            onSubmit={(event) => void submit(event)}
            onCancel={back}
            onOpenGroup={editing ? () => openGroupFromPlanner(editing) : undefined}
          />
        </main>
      ) : groupTripId ? (
        <TripGroupPage
          tripId={groupTripId}
          trip={mergedTrips.find((trip) => trip.id === groupTripId)}
          trips={mergedTrips}
          user={user}
          backTo={groupBackTo}
          onBackToTrips={back}
          onBack={() => {
            if (groupBackTo === 'trip') {
              setGroupTripId(null);
              setSelectedTrip(groupTripId);
              history.pushState(null, '', `#trip/${groupTripId}`);
            } else {
              back();
            }
          }}
          onOpenMap={(id) => {
            setGroupTripId(null);
            setActiveTripId(id);
            navigate('explore', `explore/${id}`);
          }}
          onSelectTrip={(next) => openGroup(next, groupBackTo)}
          onTripUpdated={() => load()}
          onExpired={onExpired}
        />
      ) : (
        <MyTrips
          user={user}
          activeTripId={activeTripId}
          trips={mergedTrips}
          busy={busy}
          saving={saving || loadingEdit}
          error={error}
          notice={notice}
          onNew={newTrip}
          onOpen={open}
          onEdit={(trip) => void edit(trip)}
          onDelete={(trip) => void remove(trip)}
          onRefresh={() => void load()}
          onManageGroup={(trip) => openGroup(trip, 'trips')}
          onJoined={async (member: TripMemberRecord) => {
            setJoinedRoles((prev) => ({ ...prev, [member.tripId]: member.role }));
            await load();
          }}
          onExpired={onExpired}
        />
      )}
      {pendingTripAction && (
        <TripChooserDialog
          trips={trips}
          title={
            pendingTripAction.type === 'addPlace' ? 'Choose a trip for this stop' : 'Choose a trip'
          }
          description={
            pendingTripAction.type === 'addPlace'
              ? `Select which trip should include “${pendingTripAction.place.subtitle}”.`
              : 'Select which trip itinerary to open.'
          }
          onSelect={(trip) => applyTripAction(trip, pendingTripAction)}
          onPlanNew={planNewFromChooser}
          onCancel={() => setPendingTripAction(null)}
        />
      )}
    </>
  );

  return (
    <>
      {content}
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
          onUseArea={creating && page === 'trips' && !selectedTrip ? undefined : useDiscoveryArea}
          onExpired={onExpired}
          {...discovery.assistant}
          placeActionLabel="Add to itinerary"
          onSelectPlace={
            selectedTrip
              ? (selectedPlace) => {
                  suggestionSeqRef.current += 1;
                  setActivitySuggestion({
                    id: suggestionSeqRef.current,
                    title: selectedPlace.name,
                    point: selectedPlace.point,
                  });
                }
              : undefined
          }
          onOpenRecommended={(reply) => {
            if (selectedTrip) {
              if (!openRecommendedFromItinerary()) return;
            } else if (page !== 'explore') explore();
            discovery.assistant.onOpenRecommended(reply);
            if (window.innerWidth < 1280) setAssistantOpen(false);
          }}
        />
      </TripAssistant>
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
