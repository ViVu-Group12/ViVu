import type { FormEvent } from 'react';
import type { User } from '../api';
import { parseTripDate } from './dates';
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
}: Props) {
  const showFeature = useFeatureNotice();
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
        onSubmit(event);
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
            <fieldset disabled={saving || (editing && busy) || !!onRefreshTrip}>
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
                <small>
                  {editing ? 'After saving, ' : 'After creating your trip, '}choose Open Map in My
                  Trips, expand the places panel, then select Itinerary and open Group.
                </small>
              </div>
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
            <p className="planner-feature-note">
              Enter your friend’s email, choose Editor or Viewer and select Create Code. Share the
              one-time code directly with your friend.
            </p>
          </section>
        </div>
        <aside className="planner-surface group-import" aria-label="Trip plan">
          <div className="planner-card-heading">
            <div>
              <h2>3. Start Your Group Plan</h2>
              <small>
                Create the group first, then add activities and map stops from the planner.
              </small>
            </div>
          </div>
          <div className="planner-import-tabs" role="tablist" aria-label="Plan source">
            <button
              type="button"
              role="tab"
              aria-selected="true"
              disabled={saving}
            >
              Start Blank
            </button>
          </div>
          <div className="group-blank-copy">
            <h3>{editing ? 'Keep your existing itinerary' : 'Start with a blank group'}</h3>
            <p>
              {editing
                ? 'Your saved activities stay with this trip. Update its details when you’re ready.'
                : 'Your travel dates create an empty daily schedule. Add activities from the map after creating your group.'}
            </p>
          </div>
          <div className="group-create-summary">
            <span>{editing ? 'Keep current members' : 'Summary: 1 member · no activities yet'}</span>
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
                : 'Create Group'}
            <span aria-hidden="true">→</span>
          </button>
        </aside>
      </div>
    </form>
  );
}
