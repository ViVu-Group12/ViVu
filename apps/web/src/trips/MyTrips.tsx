import { useState } from 'react';
import type { User } from '../api';
import type { PlannerTrip } from './types';
import { tripCover, tripDates, tripStatus } from './presentation';
import arrow from '../assets/planner/arrow-right.svg';
import { useFeatureNotice } from './futureFeature';
import { formatRoleLabel } from '../sprint3/api';

export function MyTrips({
  trips,
  user,
  busy,
  saving,
  error,
  notice,
  onNew,
  onOpen,
  onEdit,
  onDelete,
  onRefresh,
  onManageGroup,
}: {
  trips: PlannerTrip[];
  user?: User;
  busy: boolean;
  saving: boolean;
  error: string;
  notice: string;
  onNew: () => void;
  onOpen: (trip: PlannerTrip) => void;
  onEdit: (trip: PlannerTrip) => void;
  onDelete: (trip: PlannerTrip) => void;
  onRefresh: () => void;
  onManageGroup?: (trip: PlannerTrip) => void;
}) {
  const showFeature = useFeatureNotice();
  const [tab, setTab] = useState<'upcoming' | 'completed' | 'saved'>('upcoming');
  const upcoming = trips.filter((t) => tripStatus(t) !== 'Completed'),
    completed = trips.filter((t) => tripStatus(t) === 'Completed');
  const list = tab === 'completed' ? completed : upcoming;
  return (
    <main className="planner-page my-trips-page">
      <div className="planner-page-heading">
        <div>
          <h1>My Trips</h1>
          <p>Manage your upcoming itineraries, shared group budgets and saved stops.</p>
        </div>
        <button className="planner-primary" onClick={onNew} disabled={saving}>
          + Plan New Trip
        </button>
      </div>
      <div className="planner-tabs-stats">
        <div className="planner-tabs" role="tablist" aria-label="Trip lists">
          <button role="tab" aria-selected={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
            Upcoming ({upcoming.length})
          </button>
          <button
            role="tab"
            aria-selected={tab === 'completed'}
            onClick={() => setTab('completed')}
          >
            Completed ({completed.length})
          </button>
          <button role="tab" aria-selected={tab === 'saved'} onClick={() => showFeature('saved')}>
            Saved Places
          </button>
        </div>
        <div className="planner-stats">
          <span>
            {user?.displayName ?? 'Traveler'} · {formatRoleLabel(user?.role ?? 'TRAVELER')}
          </span>
          <small>{trips.length} Trips · Budget not set</small>
        </div>
      </div>
      {error && (
        <div className="planner-error" role="alert">
          {error}
          <button onClick={onRefresh} disabled={busy}>
            Try again
          </button>
        </div>
      )}
      {notice && (
        <p className="planner-notice" role="status">
          {notice}
        </p>
      )}
      {busy ? (
        <div className="planner-trip-grid" role="status" aria-label="Loading trips">
          {[0, 1, 2].map((i) => (
            <div key={i} className="planner-loading-card" />
          ))}
        </div>
      ) : tab === 'saved' ? (
        <div className="planner-empty">
          <h2>Keep your favorite places close</h2>
          <p>Saved places will be available with discovery.</p>
        </div>
      ) : list.length ? (
        <div className="planner-trip-grid">
          {list.map((trip, i) => {
            const status = tripStatus(trip);
            const owner = trip.role === 'OWNER' || trip.ownerId === user?.id;
            return (
              <article
                key={trip.id}
                className={`planner-trip-card ${i === 0 ? 'planner-trip-card--active' : ''}`}
              >
                <div className="planner-trip-cover">
                  <img src={tripCover(trip, i)} alt="" />
                  <span
                    className={`planner-trip-status ${status === 'Active Trip' ? 'is-active' : status === 'Completed' ? 'is-completed' : ''}`}
                  >
                    {status}
                  </span>
                  {owner && (
                    <details className="planner-trip-menu">
                      <summary aria-label={`Actions for ${trip.title}`}>⋯</summary>
                      <div>
                        <button onClick={() => onEdit(trip)} disabled={saving}>
                          Edit
                        </button>
                        <button onClick={() => onDelete(trip)} disabled={saving}>
                          Delete
                        </button>
                      </div>
                    </details>
                  )}
                </div>
                <div className="planner-trip-content">
                  <div>
                    <h2>{trip.title}</h2>
                    <p className="planner-trip-dates">{tripDates(trip)}</p>
                  </div>
                  <div className="planner-trip-metadata">
                    <div>
                      <span>
                        {trip.memberCount ?? '—'}{' '}
                        {trip.memberCount === 1 ? 'Traveler' : 'Travelers'} ·{' '}
                        {trip.role
                          ? trip.role[0] + trip.role.slice(1).toLowerCase()
                          : owner
                            ? 'Owner'
                            : 'Member'}
                      </span>
                      <small>{trip.activityCount ?? '—'} stops planned</small>
                    </div>
                    <div>
                      <small>Group Budget</small>
                      <strong>Not set</strong>
                    </div>
                  </div>
                  <div className="planner-trip-buttons">
                    <button
                      className={i === 0 ? 'planner-primary' : 'planner-outline'}
                      onClick={() => onOpen(trip)}
                      disabled={saving}
                    >
                      Open Map
                    </button>
                    <button
                      className="planner-secondary"
                      onClick={() => (onManageGroup ? onManageGroup(trip) : showFeature('group'))}
                    >
                      Group &amp; VND
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="planner-empty">
          <h2>
            {tab === 'completed' ? 'No completed trips yet' : 'Your next adventure starts here'}
          </h2>
          <p>
            {tab === 'completed'
              ? 'Your past trips will appear here.'
              : 'Plan a new trip to start building your itinerary.'}
          </p>
          <button className="planner-primary" onClick={onNew}>
            Start planning
          </button>
        </div>
      )}
      <div className="planner-group-banner">
        <div>
          <strong>Planning with friends or family?</strong>
          <p>
            Invite group members by link to co-edit your map schedule and split expenses
            automatically in VND.
          </p>
        </div>
        <button
          className="planner-primary"
          onClick={() =>
            onManageGroup && trips[0] ? onManageGroup(trips[0]) : showFeature('group')
          }
        >
          Manage Group
          <img src={arrow} alt="" />
        </button>
      </div>
    </main>
  );
}
