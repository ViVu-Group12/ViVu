import { useState, type FormEvent } from 'react';
import { ApiFailure } from '../api';
import {
  collaborationApi,
  type CollaboratorRole,
  type CreatedTripInvitation,
  type TripMemberRecord,
  type TripMemberRole,
} from './api';
import './collaboration.css';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = {
  tripId: string;
  tripTitle?: string;
  currentRole: TripMemberRole;
  initialMembers?: TripMemberRecord[];
  onExpired?: () => void;
  onUpdated?: () => Promise<void> | void;
  onClose?: () => void;
};

export function TripCollaborationPanel({
  tripId,
  tripTitle,
  currentRole,
  initialMembers = [],
  onExpired,
  onUpdated,
  onClose,
}: Props) {
  const isOwner = currentRole === 'OWNER';

  // Invite form state
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>('EDITOR');
  const [latestInvite, setLatestInvite] = useState<CreatedTripInvitation | null>(null);
  const [sessionInvites, setSessionInvites] = useState<CreatedTripInvitation[]>([]);
  const [manualInviteId, setManualInviteId] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  // Member management state
  const [members, setMembers] = useState<TripMemberRecord[]>(initialMembers);
  const [manualMemberId, setManualMemberId] = useState('');
  const [manualMemberRole, setManualMemberRole] = useState<CollaboratorRole>('EDITOR');

  // Shared UI state
  const [busyAction, setBusyAction] = useState('');
  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  function handleError(err: unknown, fallback: string) {
    if (err instanceof ApiFailure) {
      if (err.status === 401) {
        onExpired?.();
        return;
      }
      if (err.status === 403) {
        setErrorBanner(err.message || 'Only the Trip Owner can manage invitations and members.');
        return;
      }
      if (err.status === 404) {
        setErrorBanner(err.message || 'The requested invitation or member was not found.');
        return;
      }
      if (err.status === 409) {
        setErrorBanner(err.message || 'That action conflicts with the current trip state.');
        return;
      }
    }
    setErrorBanner(err instanceof Error ? err.message : fallback);
  }

  async function handleCreateInvitation(event: FormEvent) {
    event.preventDefault();
    if (busyAction || !isOwner) return;
    setStatusBanner('');
    setErrorBanner('');
    setCopiedCode('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorBanner('Enter a valid email address for the invited Traveler.');
      return;
    }

    setBusyAction('invite');
    try {
      const created = await collaborationApi.createInvitation(tripId, {
        email: trimmedEmail,
        role: inviteRole,
      });
      setLatestInvite(created);
      setSessionInvites((prev) => [created, ...prev]);
      setEmail('');
      setStatusBanner(
        `Invitation code created for ${created.email} (${created.role}). Share the code directly — ViVu does not send email.`,
      );
    } catch (err) {
      handleError(err, 'Could not create invitation code.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleCopyCode(code: string) {
    setErrorBanner('');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setCopiedCode(code);
        setStatusBanner(`Copied invitation code ${code} to clipboard.`);
      } else {
        setCopiedCode(code);
        setStatusBanner(`Copy this invitation code manually: ${code}`);
      }
    } catch {
      setStatusBanner(`Copy this invitation code manually: ${code}`);
    }
  }

  async function handleRevokeInvitation(inviteId: string) {
    if (busyAction || !isOwner) return;
    setStatusBanner('');
    setErrorBanner('');

    const trimmedId = inviteId.trim();
    if (!UUID_PATTERN.test(trimmedId)) {
      setErrorBanner('Enter a valid invitation UUID to revoke.');
      return;
    }

    setBusyAction(`revoke:${trimmedId}`);
    try {
      await collaborationApi.revokeInvitation(tripId, trimmedId);
      setSessionInvites((prev) => prev.filter((inv) => inv.id !== trimmedId));
      setLatestInvite((prev) => (prev?.id === trimmedId ? null : prev));
      setManualInviteId('');
      setStatusBanner('Invitation revoked. That code can no longer be used to join.');
    } catch (err) {
      handleError(err, 'Could not revoke invitation.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleUpdateMemberRole(memberId: string, role: CollaboratorRole) {
    if (busyAction || !isOwner) return;
    setStatusBanner('');
    setErrorBanner('');

    const trimmedId = memberId.trim();
    if (!UUID_PATTERN.test(trimmedId)) {
      setErrorBanner('Enter a valid member UUID to update permissions.');
      return;
    }

    setBusyAction(`role:${trimmedId}`);
    try {
      const updated = await collaborationApi.updateMemberRole(tripId, trimmedId, role);
      setMembers((prev) => {
        const exists = prev.some((m) => m.id === updated.id);
        return exists
          ? prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
          : [...prev, updated];
      });
      await onUpdated?.();
      setStatusBanner(`Updated member permissions to ${updated.role}.`);
    } catch (err) {
      handleError(err, 'Could not update member permissions.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleDeactivateMember(memberId: string) {
    if (busyAction || !isOwner) return;
    setStatusBanner('');
    setErrorBanner('');

    const trimmedId = memberId.trim();
    if (!UUID_PATTERN.test(trimmedId)) {
      setErrorBanner('Enter a valid member UUID to remove.');
      return;
    }

    setBusyAction(`remove:${trimmedId}`);
    try {
      await collaborationApi.deactivateMember(tripId, trimmedId);
      setMembers((prev) =>
        prev.map((m) => (m.id === trimmedId ? { ...m, status: 'INACTIVE' } : m)),
      );
      setManualMemberId('');
      await onUpdated?.();
      setStatusBanner(
        'Member removed from active access. Outstanding codes for their email were revoked and historical shares are preserved.',
      );
    } catch (err) {
      handleError(err, 'Could not remove member.');
    } finally {
      setBusyAction('');
    }
  }

  return (
    <aside className="collab-drawer" aria-label="Trip group and permissions">
      <div className="collab-header">
        <div>
          <h2>Group &amp; Permissions</h2>
          <p className="collab-muted">
            {tripTitle ? `${tripTitle} · ` : ''}Your role:{' '}
            <strong>{currentRole[0] + currentRole.slice(1).toLowerCase()}</strong>
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            className="collab-btn-secondary"
            onClick={onClose}
            disabled={Boolean(busyAction)}
          >
            Close
          </button>
        )}
      </div>

      {statusBanner && (
        <p className="collab-status" role="status">
          {statusBanner}
        </p>
      )}
      {errorBanner && (
        <p className="collab-error" role="alert">
          {errorBanner}
        </p>
      )}

      {!isOwner ? (
        <div className="collab-section">
          <p className="collab-muted">
            {currentRole === 'EDITOR'
              ? 'As an Editor, you can add, edit, and remove daily itinerary activities on this trip.'
              : 'As a Viewer, you have read-only access to this trip itinerary.'}
          </p>
          <p className="collab-muted">
            Only the Trip Owner can generate invitation codes, revoke invitations, or change member
            permissions.
          </p>
        </div>
      ) : (
        <>
          <section className="collab-section" aria-label="Invite Travelers by code">
            <h3>Invite Traveler (6-character code)</h3>
            <p className="collab-muted">
              Generate a single-use, email-bound code valid for 7 days. ViVu does not send email —
              copy and share the code directly with your companion.
            </p>
            <form
              className="collab-form"
              onSubmit={(event) => void handleCreateInvitation(event)}
              noValidate
            >
              <label className="collab-field" htmlFor="collab-invite-email">
                <span>Traveler email</span>
                <input
                  id="collab-invite-email"
                  type="email"
                  placeholder="friend@example.com"
                  value={email}
                  disabled={Boolean(busyAction)}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              <div className="collab-form-row">
                <label className="collab-field" htmlFor="collab-invite-role">
                  <span>Permission</span>
                  <select
                    id="collab-invite-role"
                    value={inviteRole}
                    disabled={Boolean(busyAction)}
                    onChange={(event) => setInviteRole(event.target.value as CollaboratorRole)}
                  >
                    <option value="EDITOR">Editor (can edit itinerary)</option>
                    <option value="VIEWER">Viewer (read-only)</option>
                  </select>
                </label>
                <button type="submit" className="collab-btn-primary" disabled={Boolean(busyAction)}>
                  {busyAction === 'invite' ? 'Generating…' : 'Create Code'}
                </button>
              </div>
            </form>

            {latestInvite && (
              <div className="collab-code-box" role="region" aria-label="Generated invitation code">
                <span className="collab-muted">
                  One-time code for <strong>{latestInvite.email}</strong> ({latestInvite.role})
                </span>
                <div className="collab-code-row">
                  <code className="collab-code-value">{latestInvite.code}</code>
                  <button
                    type="button"
                    className="collab-btn-secondary"
                    onClick={() => void handleCopyCode(latestInvite.code)}
                  >
                    {copiedCode === latestInvite.code ? 'Copied' : 'Copy Code'}
                  </button>
                </div>
                <span className="collab-muted">
                  Expires{' '}
                  {new Date(latestInvite.expiresAt).toLocaleString('en', { timeZone: 'UTC' })} UTC ·
                  Shown once only.
                </span>
              </div>
            )}

            {sessionInvites.length > 0 && (
              <ul className="collab-list" aria-label="Invitations created in this session">
                {sessionInvites.map((inv) => (
                  <li key={inv.id} className="collab-item">
                    <div className="collab-item-top">
                      <span>
                        <strong>{inv.email}</strong> · <code>{inv.code}</code>
                      </span>
                      <span className="collab-badge">{inv.role}</span>
                    </div>
                    <div className="collab-actions">
                      <button
                        type="button"
                        className="collab-btn-secondary"
                        onClick={() => void handleCopyCode(inv.code)}
                      >
                        Copy Code
                      </button>
                      <button
                        type="button"
                        className="collab-btn-danger"
                        disabled={Boolean(busyAction)}
                        onClick={() => void handleRevokeInvitation(inv.id)}
                      >
                        {busyAction === `revoke:${inv.id}` ? 'Revoking…' : 'Revoke'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="collab-form-row">
              <label className="collab-field" htmlFor="collab-revoke-id">
                <span>Revoke existing invitation by ID</span>
                <input
                  id="collab-revoke-id"
                  placeholder="Invitation UUID"
                  value={manualInviteId}
                  disabled={Boolean(busyAction)}
                  onChange={(event) => setManualInviteId(event.target.value)}
                />
              </label>
              <button
                type="button"
                className="collab-btn-danger"
                disabled={Boolean(busyAction)}
                onClick={() => void handleRevokeInvitation(manualInviteId)}
              >
                Revoke by ID
              </button>
            </div>
          </section>

          <section className="collab-section" aria-label="Manage member permissions">
            <h3>Member Permissions</h3>
            <p className="collab-muted">
              Switch companions between Editor and Viewer or remove active access. The sole Trip
              Owner cannot be demoted or removed.
            </p>

            {members.length > 0 ? (
              <ul className="collab-list" aria-label="Trip members">
                {members.map((member) => {
                  const isSelfOwner = member.role === 'OWNER';
                  const isInactive = member.status === 'INACTIVE';
                  return (
                    <li key={member.id} className="collab-item">
                      <div className="collab-item-top">
                        <span>
                          <strong>{member.displayName ?? member.email ?? member.id}</strong>
                        </span>
                        <span
                          className={`collab-badge ${isInactive ? 'collab-badge--inactive' : ''}`}
                        >
                          {member.role} · {member.status}
                        </span>
                      </div>
                      {!isSelfOwner && !isInactive && (
                        <div className="collab-actions">
                          <label className="collab-field" htmlFor={`member-role-${member.id}`}>
                            <span>Role</span>
                            <select
                              id={`member-role-${member.id}`}
                              aria-label={`Role for ${member.displayName ?? member.email ?? member.id}`}
                              value={member.role}
                              disabled={Boolean(busyAction)}
                              onChange={(event) =>
                                void handleUpdateMemberRole(
                                  member.id,
                                  event.target.value as CollaboratorRole,
                                )
                              }
                            >
                              <option value="EDITOR">EDITOR</option>
                              <option value="VIEWER">VIEWER</option>
                            </select>
                          </label>
                          <button
                            type="button"
                            className="collab-btn-danger"
                            disabled={Boolean(busyAction)}
                            onClick={() => void handleDeactivateMember(member.id)}
                          >
                            {busyAction === `remove:${member.id}` ? 'Removing…' : 'Remove'}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="collab-muted">
                Member list read endpoint is not yet exposed by the API; you can update or remove an
                active member directly by member ID below.
              </p>
            )}

            <div className="collab-form">
              <label className="collab-field" htmlFor="collab-member-id">
                <span>Member ID</span>
                <input
                  id="collab-member-id"
                  placeholder="Member UUID"
                  value={manualMemberId}
                  disabled={Boolean(busyAction)}
                  onChange={(event) => setManualMemberId(event.target.value)}
                />
              </label>
              <div className="collab-form-row">
                <label className="collab-field" htmlFor="collab-member-role">
                  <span>New role</span>
                  <select
                    id="collab-member-role"
                    value={manualMemberRole}
                    disabled={Boolean(busyAction)}
                    onChange={(event) =>
                      setManualMemberRole(event.target.value as CollaboratorRole)
                    }
                  >
                    <option value="EDITOR">EDITOR</option>
                    <option value="VIEWER">VIEWER</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="collab-btn-secondary"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleUpdateMemberRole(manualMemberId, manualMemberRole)}
                >
                  Update Role
                </button>
                <button
                  type="button"
                  className="collab-btn-danger"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleDeactivateMember(manualMemberId)}
                >
                  Remove Member
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </aside>
  );
}
