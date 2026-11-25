import React, { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiFailure } from './api';
import { Itinerary } from './itinerary/Itinerary';

type Trip = {
  id: string;
  ownerId: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  timezone: string;
  version: number;
};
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
export function Trips({ onExpired }: { onExpired: () => void }) {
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
    setError('');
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
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const edit = (trip: Trip) => {
    setEditing(trip);
    setDraft({
      title: trip.title,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      timezone: trip.timezone,
    });
  };
  const remove = async (trip: Trip) => {
    if (!confirm(`Delete “${trip.title}” and its planning data? This cannot be undone.`)) return;
    setError('');
    try {
      await request(`/trips/${trip.id}`, {
        method: 'DELETE',
        headers: { 'X-Confirm-Delete': trip.id },
      });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (selectedTrip)
    return (
      <Itinerary
        key={selectedTrip}
        tripId={selectedTrip}
        onExpired={onExpired}
        onBack={() => {
          history.pushState(null, '', location.pathname);
          setSelectedTrip(null);
        }}
      />
    );
  return (
    <main>
      <header>
        <p className="eyebrow">ViVu · Private itinerary</p>
        <h1>Your trips</h1>
        <p>Create a plan that remains yours. Only active members can see it.</p>
      </header>
      <section className="panel">
        <h2>{editing ? 'Edit trip' : 'Plan a new trip'}</h2>
        <form onSubmit={submit}>
          <label>
            Trip name
            <input
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            Destination
            <input
              required
              value={draft.destination}
              onChange={(e) => setDraft({ ...draft, destination: e.target.value })}
            />
          </label>
          <div className="row">
            <label>
              Start date
              <input
                required
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
              />
            </label>
            <label>
              End date
              <input
                required
                type="date"
                value={draft.endDate}
                min={draft.startDate}
                onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
              />
            </label>
          </div>
          <label>
            Timezone
            <input
              required
              value={draft.timezone}
              onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
            />
          </label>
          <div className="actions">
            <button disabled={busy}>{editing ? 'Save changes' : 'Create trip'}</button>
            {editing && (
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  setEditing(null);
                  setDraft(empty);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section>
        <div className="section-title">
          <h2>Saved trips</h2>
          <button className="text" onClick={() => void load()}>
            Refresh
          </button>
        </div>
        {busy ? (
          <p className="state">Loading trips…</p>
        ) : trips.length === 0 ? (
          <p className="state">No trips yet. Start with the plan above.</p>
        ) : (
          <div className="grid">
            {trips.map((t) => (
              <article key={t.id}>
                <div>
                  <span className="pill">Private</span>
                  <h3>{t.title}</h3>
                  <p className="destination">{t.destination}</p>
                  <p>
                    {t.startDate} → {t.endDate}
                  </p>
                  <small>
                    {t.timezone} · version {t.version}
                  </small>
                </div>
                <div className="actions">
                  <button
                    onClick={() => {
                      location.hash = `trip/${t.id}`;
                      setSelectedTrip(t.id);
                    }}
                  >
                    Open itinerary
                  </button>
                  <button className="secondary" onClick={() => edit(t)}>
                    Edit
                  </button>
                  <button className="danger" onClick={() => void remove(t)}>
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
