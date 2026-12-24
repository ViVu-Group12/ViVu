import { useState, type FormEvent } from 'react';
import { ApiFailure } from '../api';
import { collaborationApi, isValidInvitationCode, type TripMemberRecord } from './api';
import './collaboration.css';

type Props = {
  onJoined: (member: TripMemberRecord) => Promise<void> | void;
  onExpired?: () => void;
  onClose?: () => void;
};

export function JoinTripByCode({ onJoined, onExpired, onClose }: Props) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setStatus('');

    const trimmed = code.trim();
    if (!isValidInvitationCode(trimmed)) {
      setError('Enter a valid 6-character invitation code containing both letters and numbers.');
      return;
    }

    setBusy(true);
    try {
      const member = await collaborationApi.acceptInvitation(trimmed);
      setCode('');
      const roleLabel = member.role[0] + member.role.slice(1).toLowerCase();
      try {
        await onJoined(member);
        setStatus(
          `Joined trip as ${roleLabel}. Your trip list and permissions have been refreshed.`,
        );
      } catch {
        setStatus(
          `Joined trip as ${roleLabel}, but your trip list could not be refreshed automatically. Reload My Trips to see the trip.`,
        );
      }
    } catch (err) {
      if (err instanceof ApiFailure) {
        if (err.status === 401) {
          onExpired?.();
          return;
        }
        if (err.status === 404) {
          setError(
            'Invitation code is unavailable, expired, revoked, already used, or does not match your signed-in email.',
          );
          return;
        }
        if (err.status === 429) {
          const waitText = err.retryAfter
            ? ` Please wait ${err.retryAfter} seconds before trying again.`
            : ' Please wait a moment before trying again.';
          setError(`Too many invitation code attempts (429).${waitText}`);
          return;
        }
        if (err.status === 403) {
          setError(err.message || 'A signed-in, verified Traveler account is required to join.');
          return;
        }
      }
      setError(err instanceof Error ? err.message : 'Could not accept invitation code.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="collab-card" aria-label="Join trip with invitation code">
      <div className="collab-header">
        <div>
          <h2>Join a Trip with Code</h2>
          <p className="collab-muted">
            Enter the 6-character code shared by the Trip Owner. Codes are tied to your verified
            account email and are case-insensitive.
          </p>
        </div>
        {onClose && (
          <button type="button" className="collab-btn-secondary" onClick={onClose} disabled={busy}>
            Close
          </button>
        )}
      </div>

      {status && (
        <p className="collab-status" role="status">
          {status}
        </p>
      )}
      {error && (
        <p className="collab-error" role="alert">
          {error}
        </p>
      )}

      <form className="collab-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="collab-form-row">
          <label className="collab-field" htmlFor="join-trip-code-input">
            <span>Invitation code (6 characters)</span>
            <input
              id="join-trip-code-input"
              className="collab-code-input"
              autoComplete="off"
              placeholder="e.g. A1B2C3"
              value={code}
              disabled={busy}
              onChange={(event) => {
                setCode(event.target.value.replace(/\s+/g, '').slice(0, 6));
                setError('');
              }}
            />
          </label>
          <button type="submit" className="collab-btn-primary" disabled={busy}>
            {busy ? 'Joining…' : 'Join Trip'}
          </button>
        </div>
      </form>
    </section>
  );
}
