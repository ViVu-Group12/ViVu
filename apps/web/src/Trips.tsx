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
import type { PlannerTrip } from './trips/types';
import { FeatureProvider } from './trips/FeatureNotice';
import { pageFromHash } from './trips/navigation';
import type { TravelerPage } from './trips/navigation';
import { Destinations, Explore, PlaceDetail } from './trips/Discovery';
import { TravelerHome } from './trips/Home';
import { Profile } from './trips/Profile';
import { designPlaces } from './trips/destinations';
import type { DesignPlace } from './trips/destinations';
import { readTripDraft, saveTripDraft, clearTripDraft } from './trips/draft';
import { AdminWorkspace } from './admin/AdminWorkspace';
import { AdminModeration } from './moderation/AdminModeration';
import type { TripMemberRecord, TripMemberRole } from './collaboration/api';
import { TripGroupPage } from './collaboration/TripGroupPage';
import './trips/navigation.css';
import './trips/explore-figma.css';

type Trip = PlannerTrip;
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
    title: string;
    point?: PlacePoint;
  }>();
  const [activeTripId, setActiveTripId] = useState(
    () => /^#(?:trip|explore|group)\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? '',
  );
  const [creating, setCreating] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<string | null>(
    () => /^#trip\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null,
  );
  const [groupTripId, setGroupTripId] = useState<string | null>(
    () => /^#group\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null,
  );
  const [groupBackTo, setGroupBackTo] = useState<'trips' | 'trip'>('trips');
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
      setSelectedTrip(nextTrip);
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
    [editing, setEditing] = useState<Trip | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState('');
  const [saving, setSaving] = useState(false),
    [loadingEdit, setLoadingEdit] = useState(false),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [notice, setNotice] = useState('');
  const [editStatus, setEditStatus] = useState<'current' | 'stale' | 'review'>('current');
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
          : 'Trip created. Choose Group & VND on your trip card or Manage Group to invite members and track shared expenses.',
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
    setGroupTripId(null);
    history.pushState(null, '', next === 'trips' ? location.pathname : `#${path}`);
    setError('');
  };
  const openGroup = (tripOrId: Trip | string, from: 'trips' | 'trip' = 'trips') => {
    if (mutationPending.current) return;
    const id = typeof tripOrId === 'string' ? tripOrId : tripOrId.id;
    setActivitySuggestion(undefined);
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
    setActivitySuggestion({ title: next.subtitle, point });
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
  const selectedMetadata = trips.find((trip) => trip.id === selectedTrip);
  if (selectedTrip)
    return (
      <Itinerary
        key={selectedTrip}
        tripId={selectedTrip}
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
        suggestedTitle={activitySuggestion?.title}
        suggestedPoint={activitySuggestion?.point}
        onNavigationGuard={registerNavigationGuard}
        onRecommended={() => {
          setActivitySuggestion(undefined);
          setActiveTripId(selectedTrip);
          navigate('explore', `explore/${selectedTrip}`);
        }}
        onOpenGroup={() => openGroup(selectedTrip, 'trip')}
        onExpired={onExpired}
        renderHeader={(back) => (
          <>
            <PlannerHeader
              user={user}
              trip={trips.find((trip) => trip.id === selectedTrip)}
              onPlanner={back}
              activePage="explore"
              onNavigate={(next) => {
                if (back() !== false) navigate(next);
              }}
              onOpen={() => {}}
              onGroup={(trip) => {
                if (back() !== false) openGroup(trip, 'trip');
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
          void load();
        }}
      />
    );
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
    setGroupTripId(null);
    setActiveTripId(trip.id);
    navigate('explore', `explore/${trip.id}`);
  };
  const mergedTrips = trips.map((trip) =>
    trip.role || !joinedRoles[trip.id] ? trip : { ...trip, role: joinedRoles[trip.id] },
  );
  const editingHasUnsavedChanges =
    !!editing &&
    (Object.keys(empty) as (keyof Draft)[]).some((key) => draft[key] !== tripDetails(editing)[key]);
  return (
    <>
      <PlannerHeader
        user={user}
        trip={activeTrip}
        onPlanner={back}
        onNavigate={navigate}
        activePage={page}
        onOpen={open}
        onGroup={(trip) => openGroup(trip, 'trips')}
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
            onSubmit={(event) => void submit(event)}
            onCancel={back}
            onOpenGroup={
              editing
                ? () => {
                    if (
                      editingHasUnsavedChanges &&
                      !window.confirm(
                        'You have unsaved changes to this trip. Leave without saving to open Group & Expenses?',
                      )
                    ) {
                      return;
                    }
                    openGroup(editing, 'trips');
                  }
                : undefined
            }
          />
        </main>
      ) : groupTripId ? (
        <TripGroupPage
          tripId={groupTripId}
          trip={mergedTrips.find((trip) => trip.id === groupTripId)}
          trips={mergedTrips}
          user={user}
          backTo={groupBackTo}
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
          activeTripId={activeTripId || selectedTrip}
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
          onManageGroup={(trip) => {
            if (trip) {
              openGroup(trip, 'trips');
            } else {
              newTrip();
              setNotice('Create a trip first to invite members and manage shared VND expenses.');
            }
          }}
          onJoined={async (member: TripMemberRecord) => {
            setJoinedRoles((prev) => ({ ...prev, [member.tripId]: member.role }));
            await load();
          }}
          onExpired={onExpired}
        />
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
