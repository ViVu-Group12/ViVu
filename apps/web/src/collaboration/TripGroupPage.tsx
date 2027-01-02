import { useEffect, useState } from 'react';
import { api, ApiFailure } from '../api';
import type { User } from '../api';
import type { PlannerTrip } from '../trips/types';
import { tripDates } from '../trips/presentation';
import { TripCollaborationPanel } from './TripCollaborationPanel';
import { TripExpensesPanel } from '../expenses/TripExpensesPanel';
import './group-workspace.css';

type Props = {
  tripId: string;
  trip?: PlannerTrip;
  trips: PlannerTrip[];
  user?: User;
  backTo: 'trips' | 'trip';
  onBack: () => void;
  onBackToTrips: () => void;
  onOpenMap: (tripId: string) => void;
  onSelectTrip: (trip: PlannerTrip) => void;
  onTripUpdated: () => Promise<void> | void;
  onExpired: () => void;
};

export function TripGroupPage({
  tripId,
  trip,
  trips,
  user,
  backTo,
  onBack,
  onBackToTrips,
  onOpenMap,
  onSelectTrip,
  onTripUpdated,
  onExpired,
}: Props) {
  const [fetchedTrip, setFetchedTrip] = useState<PlannerTrip | null>(null);
  const [loadingTrip, setLoadingTrip] = useState(!trip);
  const [tripError, setTripError] = useState('');
  const [activeMemberCount, setActiveMemberCount] = useState<number | null>(
    trip?.memberCount ?? null,
  );
  const [expensesRefreshKey, setExpensesRefreshKey] = useState(0);

  const resolvedTrip = trip ?? (fetchedTrip?.id === tripId ? fetchedTrip : null);

  useEffect(() => {
    setActiveMemberCount(trip?.memberCount ?? null);
  }, [tripId, trip?.memberCount]);

  useEffect(() => {
    if (trip) {
      setLoadingTrip(false);
      setTripError('');
      return;
    }
    let cancelled = false;
    setLoadingTrip(true);
    setTripError('');
    void (async () => {
      try {
        const latest = await api<PlannerTrip>(`/trips/${encodeURIComponent(tripId)}`, {
          cache: 'no-store',
        });
        if (!cancelled) {
          setFetchedTrip(latest);
          setActiveMemberCount(latest.memberCount ?? null);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiFailure && err.status === 401) {
          onExpired();
          return;
        }
        setTripError(err instanceof Error ? err.message : 'Could not load this travel group.');
      } finally {
        if (!cancelled) setLoadingTrip(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tripId, trip, onExpired]);

  const backLabel = backTo === 'trip' ? '← Back to Itinerary' : '← Back to My Trips';

  if (loadingTrip && !resolvedTrip) {
    return (
      <main className="planner-page group-workspace-page" aria-label="Group and expenses">
        <button type="button" className="planner-back" onClick={onBack}>
          {backLabel}
        </button>
        <div className="group-loading-card" role="status">
          Loading travel group…
        </div>
      </main>
    );
  }

  if (tripError || !resolvedTrip) {
    return (
      <main className="planner-page group-workspace-page" aria-label="Group and expenses">
        <button type="button" className="planner-back" onClick={onBack}>
          {backLabel}
        </button>
        <div className="group-error-card" role="alert">
          <h1>Travel group unavailable</h1>
          <p>{tripError || 'This trip could not be found or you do not have access to it.'}</p>
          <button type="button" className="planner-primary" onClick={onBackToTrips}>
            Back to My Trips
          </button>
        </div>
      </main>
    );
  }

  const currentRole = resolvedTrip.role ?? (resolvedTrip.ownerId === user?.id ? 'OWNER' : 'VIEWER');
  const isOwner = currentRole === 'OWNER';
  const roleLabel = currentRole[0] + currentRole.slice(1).toLowerCase();
  const displayCount = activeMemberCount ?? resolvedTrip.memberCount ?? null;
  const memberCountText =
    displayCount !== null
      ? ` · ${displayCount} ${displayCount === 1 ? 'Traveler' : 'Travelers'}`
      : '';

  const focusInviteInput = () => {
    const input = document.getElementById('collab-invite-email');
    if (input instanceof HTMLInputElement) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.focus();
    }
  };

  return (
    <main className="planner-page group-workspace-page" aria-label="Group and expenses">
      <button type="button" className="planner-back" onClick={onBack}>
        {backLabel}
      </button>

      <header className="group-page-head">
        <div className="group-title-block">
          <h1>{resolvedTrip.title} · Group &amp; Expenses</h1>
          <div className="group-meta-row">
            <span className="planner-chip">
              {tripDates(resolvedTrip)}
              {memberCountText}
            </span>
            <span
              className={`group-role-pill ${
                currentRole === 'OWNER'
                  ? 'group-role-pill--owner'
                  : currentRole === 'VIEWER'
                    ? 'group-role-pill--viewer'
                    : ''
              }`}
            >
              {roleLabel}
            </span>
          </div>
        </div>

        <div className="group-page-actions">
          {trips.length > 1 && (
            <label className="group-switcher">
              <span className="group-sr-only">Switch travel group</span>
              <select
                aria-label="Switch travel group"
                value={tripId}
                onChange={(event) => {
                  const next = trips.find((item) => item.id === event.target.value);
                  if (next) onSelectTrip(next);
                }}
              >
                {trips.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" className="planner-outline" onClick={() => onOpenMap(tripId)}>
            Open Map
          </button>
          {isOwner && (
            <button type="button" className="planner-primary" onClick={focusInviteInput}>
              + Invite Member
            </button>
          )}
        </div>
      </header>

      {!isOwner && (
        <div className="group-readonly-banner" role="note">
          <strong>{roleLabel} access</strong>
          <span>
            Only the Trip Owner can manage the budget, invitations and member permissions. You can
            record, edit and delete expenses you paid.{' '}
            {currentRole === 'EDITOR'
              ? 'You can also edit the itinerary and delete other members’ expenses after confirmation.'
              : 'You can view the itinerary and other members’ expenses.'}
          </span>
        </div>
      )}

      <div className="group-grid">
        <TripCollaborationPanel
          key={`members-${tripId}`}
          tripId={tripId}
          tripTitle={resolvedTrip.title}
          currentRole={currentRole}
          variant="page"
          onExpired={onExpired}
          onMembersLoaded={setActiveMemberCount}
          onUpdated={async () => {
            setExpensesRefreshKey((key) => key + 1);
            await onTripUpdated();
          }}
        />
        <TripExpensesPanel
          key={`expenses-${tripId}`}
          tripId={tripId}
          role={currentRole}
          defaultDate={resolvedTrip.startDate}
          variant="page"
          refreshKey={expensesRefreshKey}
          onExpired={onExpired}
        />
      </div>
    </main>
  );
}
