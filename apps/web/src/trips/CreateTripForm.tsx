import { useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '../api';
import type { PlannerTrip } from './types';
import { parseTripDate } from './dates';
import { tripCover, tripDuration } from './presentation';
import './trips.css';
import { useFeatureNotice } from './futureFeature';
import down from '../assets/traveler/2a12d.svg';

export type TripDraft = {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  timezone: string;
};
type Props = {
  draft: TripDraft;
  editing: boolean;
  onRefreshTrip?: () => void;
  latest?: TripDraft;
  busy: boolean;
  saving: boolean;
  error: string;
  fieldErrors: Record<string, string>;
  onChange: (draft: TripDraft) => void;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
  user?: User;
  trips?: PlannerTrip[];
};
export function CreateTripForm({
  draft,
  editing,
  onRefreshTrip,
  latest,
  busy,
  saving,
  error,
  fieldErrors,
  onChange,
  onSubmit,
  user,
  trips = [],
}: Props) {
  const showFeature = useFeatureNotice();
  const [selectedPlan, setSelectedPlan] = useState(trips[0]?.id ?? '');
  const [tab, setTab] = useState<'plans' | 'blank'>('blank');
  const start = parseTripDate(draft.startDate);
  const field = (key: keyof TripDraft, label: string, type = 'text', placeholder?: string) => {
    const id = `trip-${key}`;
    return (
      <div className="planner-form-field">
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          type={type}
          value={draft[key]}
          placeholder={placeholder}
          required
          min={
            type === 'date'
              ? key === 'endDate' && start
                ? draft.startDate
                : '0001-01-01'
              : undefined
          }
          max={type === 'date' ? '9999-12-31' : undefined}
          aria-invalid={!!fieldErrors[key]}
          aria-describedby={fieldErrors[key] ? `${id}-error` : undefined}
          onChange={(event) => onChange({ ...draft, [key]: event.target.value })}
        />
        {fieldErrors[key] && (
          <p id={`${id}-error`} className="planner-field-error">
            {fieldErrors[key]}
          </p>
        )}
      </div>
    );
  };
  const initials = (user?.displayName ?? 'Traveler')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  return (
    <form
      aria-label="Trip details"
      onSubmit={(event) => {
        event.preventDefault();
        if (tab === 'blank') onSubmit(event);
        else showFeature('import');
      }}
      noValidate
    >
      <div className="create-group-workspace">
        <div className="create-group-left">
          <section className="planner-surface group-details">
            <div className="planner-card-heading">
              <h2>1. Group Details</h2>
              <small>Shared trip workspace &amp; default currency</small>
            </div>
            <fieldset disabled={saving || (editing && busy)}>
              <div className="planner-form-row">
                {field('title', 'Group name', 'text', 'Name your travel group')}
                {field('destination', 'Destination', 'text', 'Where are you heading?')}
              </div>
              <div className="planner-form-row group-date-row">
                <div>
                  <span className="planner-form-label">Travel dates</span>
                  <div className="group-date-inputs">
                    {field('startDate', 'Start date', 'date')}
                    {field('endDate', 'End date', 'date')}
                  </div>
                </div>
                <div className="planner-form-field">
                  <label htmlFor="group-currency">Group currency</label>
                  <button
                    type="button"
                    className="planner-form-select"
                    id="group-currency"
                    onClick={() => showFeature('expenses')}
                  >
                    VND (₫)
                    <img src={down} alt="" />
                  </button>
                </div>
                <div className="planner-form-field">
                  <label htmlFor="group-split">Default split</label>
                  <button
                    type="button"
                    className="planner-form-select"
                    id="group-split"
                    onClick={() => showFeature('expenses')}
                  >
                    Split equally
                    <img src={down} alt="" />
                  </button>
                </div>
              </div>
              <details className="planner-timezone">
                <summary>Timezone · {draft.timezone || 'Choose timezone'}</summary>
                {field('timezone', 'Timezone')}
              </details>
              {fieldErrors.timezone && (
                <p className="planner-field-error">{fieldErrors.timezone}</p>
              )}
            </fieldset>
          </section>
          <section className="planner-surface group-invites">
            <div className="planner-card-heading">
              <div>
                <h2>2. Invite Members</h2>
                <small>Invite friends by email or share an instant join link</small>
              </div>
              <span className="planner-chip">1 traveler ready</span>
            </div>
            <div className="group-invite-row">
              <input
                aria-label="Invite email"
                placeholder="Enter friend's email (e.g. huy.tran@gmail.com)…"
              />
              <select aria-label="Invitation role" defaultValue="Editor">
                <option>Editor</option>
                <option>Viewer</option>
              </select>
              <button
                type="button"
                className="planner-primary"
                onClick={() => showFeature('invite')}
              >
                + Invite
              </button>
            </div>
            <div className="group-member-grid">
              <div className="group-member">
                <span className="planner-avatar">{initials}</span>
                <div>
                  <strong>{user?.displayName ?? 'Traveler'} (You)</strong>
                  <small>{user?.email ?? 'Trip Owner'}</small>
                </div>
                <span className="group-owner-role">Owner</span>
              </div>
            </div>
            <div className="group-share-link">
              <span>Share join link: available after invitations are enabled</span>
              <button type="button" onClick={() => showFeature('invite')}>
                Copy Invite Link
              </button>
            </div>
            <p className="planner-feature-note">Group invitations are not available yet.</p>
          </section>
        </div>
        <aside className="planner-surface group-import" aria-label="Import plan">
          <div className="planner-card-heading">
            <div>
              <h2>3. Import Plan into Group</h2>
              <small>
                Bring an existing itinerary, map route &amp; estimated costs into this group.
              </small>
            </div>
          </div>
          <div className="planner-import-tabs" role="tablist" aria-label="Plan source">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'plans'}
              onClick={() => setTab('plans')}
              disabled={saving}
            >
              My Plans ({trips.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={false}
              onClick={() => showFeature('assistant')}
            >
              Trip Assistant
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'blank'}
              onClick={() => setTab('blank')}
              disabled={saving}
            >
              Start Blank
            </button>
          </div>
          {tab === 'plans' ? (
            <>
              <div className="group-plan-list">
                {trips.length ? (
                  trips.map((trip, index) => (
                    <div className="group-plan-option" key={trip.id}>
                      <img src={tripCover(trip, index)} alt="" />
                      <div>
                        <strong>
                          {trip.title} · {tripDuration(trip)}-Day Plan
                        </strong>
                        <small>
                          {tripDuration(trip)} Days · {trip.activityCount ?? '—'} map stops
                        </small>
                        <small>Saved in My Trips</small>
                      </div>
                      <input
                        type="radio"
                        name="import-plan"
                        checked={selectedPlan === trip.id}
                        onChange={() => setSelectedPlan(trip.id)}
                        aria-label={`Import ${trip.title}`}
                      />
                    </div>
                  ))
                ) : (
                  <p className="group-blank-copy">
                    No saved plans yet. Choose Start Blank to begin a new trip.
                  </p>
                )}
              </div>
              <div className="group-import-options">
                <span>WHAT GETS IMPORTED</span>
                {[
                  'Copy all stops, schedule times & map route',
                  'Pre-fill estimated costs into Group Expenses (VND)',
                  'Keep my original personal copy untouched',
                ].map((text) => (
                  <label key={text}>
                    <input type="checkbox" defaultChecked />
                    {text}
                  </label>
                ))}
              </div>
              <p className="planner-feature-note">
                Plan import is not available yet. Choose Start Blank to create a new trip.
              </p>
            </>
          ) : (
            <div className="group-blank-copy">
              <h3>{editing ? 'Keep your existing itinerary' : 'Start with a blank group'}</h3>
              <p>
                {editing
                  ? 'Your saved activities stay with this trip. Update its details when you’re ready.'
                  : 'Your travel dates create an empty daily schedule. Add activities from the map after creating your group.'}
              </p>
            </div>
          )}
          <div className="group-create-summary">
            <span>Summary: 1 member · 0 stops imported</span>
            <strong>Budget not set</strong>
          </div>
          {latest && (
            <div className="planner-notice" role="status">
              <strong>Review your changes before saving.</strong>
              <p>
                Currently saved: {latest.title} · {latest.destination}
              </p>
              <p>
                {latest.startDate} – {latest.endDate} · {latest.timezone}
              </p>
            </div>
          )}
          {error && (
            <div className="planner-error" role="alert">
              {error}
            </div>
          )}
          {onRefreshTrip && (
            <button
              type="button"
              className="planner-outline"
              disabled={busy}
              onClick={onRefreshTrip}
            >
              {busy ? 'Loading…' : 'Review latest trip'}
            </button>
          )}
          <button
            className="planner-primary group-create-button"
            type="submit"
            disabled={busy || saving || !!onRefreshTrip}
          >
            {saving
              ? 'Saving…'
              : editing
                ? 'Save changes'
                : tab === 'plans'
                  ? 'Create Group & Import Plan'
                  : 'Create Group'}
            <span aria-hidden="true">→</span>
          </button>
        </aside>
      </div>
    </form>
  );
}
