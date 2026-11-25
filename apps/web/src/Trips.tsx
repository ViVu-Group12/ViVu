import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiFailure } from './api';
import { Itinerary } from './itinerary/Itinerary';
import { CreateTripForm } from './trips/CreateTripForm';
import { parseTripDate } from './trips/dates';
import type { User } from './api';
import { PlannerHeader } from './trips/PlannerHeader';
import { MyTrips } from './trips/MyTrips';
import type { PlannerTrip } from './trips/types';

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
export function Trips({
  onExpired,
  user,
  onLogout,
  signingOut,
  accountError,
}: {
  onExpired: () => void;
  user?: User;
  onLogout?: () => void;
  signingOut?: boolean;
  accountError?: string;
}) {
  const [creating, setCreating] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<string | null>(
    () => /^#trip\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null,
  );
  useEffect(() => {
    const changed = () =>
      setSelectedTrip(/^#trip\/([a-f0-9-]{36})$/i.exec(location.hash)?.[1] ?? null);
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
    [draft, setDraft] = useState<Draft>(empty),
    [editing, setEditing] = useState<Trip | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState('');
  const [saving, setSaving] = useState(false),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [notice, setNotice] = useState('');
  const mutationPending = useRef(false);
  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      setTrips((await request<{ items: Trip[] }>('/trips')).items);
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
      new Intl.DateTimeFormat('en', { timeZone: draft.timezone });
      if (!draft.timezone) throw new Error();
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
      } else {
        await request('/trips', { method: 'POST', body: JSON.stringify(draft) });
      }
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
    setDraft({
      title: trip.title,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      timezone: trip.timezone,
    });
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
  if (selectedTrip)
    return (
      <Itinerary
        key={selectedTrip}
        tripId={selectedTrip}
        onExpired={onExpired}
        renderHeader={(back) => (
          <>
            <PlannerHeader
              user={user}
              trip={trips.find((trip) => trip.id === selectedTrip)}
              onPlanner={back}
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
          void load();
        }}
      />
    );
  const back = () => {
    if (saving) return;
    setCreating(false);
    setEditing(null);
    setDraft(empty);
    setError('');
    setFieldErrors({});
  };
  const open = (trip: Trip) => {
    location.hash = `trip/${trip.id}`;
    setSelectedTrip(trip.id);
  };
  return (
    <>
      <PlannerHeader
        user={user}
        trip={trips[0]}
        onPlanner={back}
        onOpen={open}
        onLogout={onLogout}
        signingOut={signingOut}
      />
      {accountError && (
        <p role="alert" className="planner-error">
          {accountError}
        </p>
      )}
      {creating ? (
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
              disabled
              title="Draft saving is not available yet"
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
          trips={trips}
          busy={busy}
          saving={saving}
          error={error}
          notice={notice}
          onNew={() => {
            setCreating(true);
            setNotice('');
            setError('');
          }}
          onOpen={open}
          onEdit={edit}
          onDelete={(trip) => void remove(trip)}
          onRefresh={() => void load()}
        />
      )}
    </>
  );
}
