import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiFailure } from '../api';
import {
  collaborationApi,
  type CollaboratorRole,
  type CreatedTripInvitation,
  type PendingTripInvitation,
  type TripMemberRecord,
  type TripMemberRole,
} from './api';
import './collaboration.css';

type Props = {
  tripId: string;
  tripTitle?: string;
  currentRole: TripMemberRole;
  variant?: 'page' | 'drawer';
  onMembersLoaded?: (activeCount: number) => void;
  onExpired?: () => void;
  onUpdated?: () => Promise<void> | void;
  onClose?: () => void;
};

function initialsFor(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function roleChipClass(role: TripMemberRole, isInactive: boolean): string {
  if (isInactive) return 'collab-badge collab-badge--inactive';
  if (role === 'OWNER') return 'collab-badge collab-badge--owner';
  if (role === 'VIEWER') return 'collab-badge collab-badge--viewer';
  return 'collab-badge';
}

export function TripCollaborationPanel({
  tripId,
  tripTitle,
  currentRole,
  variant = 'drawer',
  onMembersLoaded,
  onExpired,
  onUpdated,
  onClose,
}: Props) {
  const isOwner = currentRole === 'OWNER';
  const isPage = variant === 'page';
  const loadGenRef = useRef(0);

  // Invite form & pending invitations state
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>('EDITOR');
  const [latestInvite, setLatestInvite] = useState<CreatedTripInvitation | null>(null);
  const [createdCodes, setCreatedCodes] = useState<Record<string, string>>({});
  const [pendingInvites, setPendingInvites] = useState<PendingTripInvitation[]>([]);
  const [copiedCode, setCopiedCode] = useState('');

  // Member management state
  const [members, setMembers] = useState<TripMemberRecord[]>([]);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Shared UI state
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  const formatApiError = useCallback(
    (err: unknown, fallback: string): string | null => {
      if (err instanceof ApiFailure) {
        if (err.status === 401) {
          onExpired?.();
          return null;
        }
        const fieldDetails = Object.values(err.fieldErrors).filter(Boolean).join(' ');
        if (err.status === 400 && fieldDetails) {
          return fieldDetails;
        }
        if (err.status === 403) {
          return err.message || 'Only the Trip Owner can manage invitations and members.';
        }
        if (err.status === 404) {
          return err.message || 'The requested invitation or member was not found.';
        }
        if (err.status === 409) {
          return err.message || 'That action conflicts with the current trip state.';
        }
      }
      return err instanceof Error ? err.message : fallback;
    },
    [onExpired],
  );

  const handleError = useCallback(
    (err: unknown, fallback: string) => {
      const message = formatApiError(err, fallback);
      if (message) setErrorBanner(message);
    },
    [formatApiError],
  );

  const loadCollaborationData = useCallback(async () => {
    const gen = ++loadGenRef.current;
    setLoading(true);
    setLoadError('');
    try {
      const [membersRes, invitesRes] = await Promise.all([
        collaborationApi.listMembers(tripId),
        isOwner ? collaborationApi.listInvitations(tripId) : Promise.resolve({ items: [] }),
      ]);
      if (gen !== loadGenRef.current) return;
      setMembers(membersRes.items);
      onMembersLoaded?.(membersRes.items.filter((m) => m.status === 'ACTIVE').length);
      setPendingInvites(invitesRes.items);
    } catch (err) {
      if (gen !== loadGenRef.current) return;
      const message = formatApiError(err, 'Could not load trip members and invitations.');
      if (message) setLoadError(message);
    } finally {
      if (gen === loadGenRef.current) setLoading(false);
    }
  }, [tripId, isOwner, formatApiError, onMembersLoaded]);

  const invalidateLoad = useCallback(() => {
    loadGenRef.current++;
  }, []);

  useEffect(() => {
    setEmail('');
    setLatestInvite(null);
    setCreatedCodes({});
    setCopiedCode('');
    setConfirmRemoveId(null);
    setStatusBanner('');
    setErrorBanner('');
    void loadCollaborationData();
    return invalidateLoad;
  }, [loadCollaborationData, invalidateLoad]);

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
      setCreatedCodes((prev) => ({ ...prev, [created.id]: created.code }));
      setPendingInvites((prev) => [
        {
          id: created.id,
          tripId: created.tripId,
          email: created.email,
          role: created.role,
          expiresAt: created.expiresAt,
        },
        ...prev.filter((inv) => inv.id !== created.id),
      ]);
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

    setBusyAction(`revoke:${inviteId}`);
    try {
      await collaborationApi.revokeInvitation(tripId, inviteId);
      setPendingInvites((prev) => prev.filter((inv) => inv.id !== inviteId));
      setLatestInvite((prev) => (prev?.id === inviteId ? null : prev));
      setCreatedCodes((prev) => {
        if (!(inviteId in prev)) return prev;
        const next = { ...prev };
        delete next[inviteId];
        return next;
      });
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
    setConfirmRemoveId(null);

    setBusyAction(`role:${memberId}`);
    try {
      const updated = await collaborationApi.updateMemberRole(tripId, memberId, role);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === updated.id ? { ...m, role: updated.role, status: updated.status } : m,
        ),
      );
      try {
        await onUpdated?.();
      } catch {
        // Mutation succeeded; ignore itinerary refresh error so status reflects actual server state.
      }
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

    setBusyAction(`remove:${memberId}`);
    try {
      await collaborationApi.deactivateMember(tripId, memberId);
      setConfirmRemoveId(null);
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, status: 'INACTIVE' } : m)));
      setStatusBanner(
        'Member removed from active access. Outstanding codes for their email were revoked and historical shares are preserved.',
      );
      try {
        const [membersRes, invitesRes] = await Promise.all([
          collaborationApi.listMembers(tripId),
          collaborationApi.listInvitations(tripId),
        ]);
        setMembers(membersRes.items);
        onMembersLoaded?.(membersRes.items.filter((m) => m.status === 'ACTIVE').length);
        setPendingInvites(invitesRes.items);
        const activeInviteIds = new Set(invitesRes.items.map((inv) => inv.id));
        setLatestInvite((prev) => (prev && activeInviteIds.has(prev.id) ? prev : null));
        await onUpdated?.();
      } catch {
        // Member deactivation already succeeded on the server.
      }
    } catch (err) {
      handleError(err, 'Could not remove member.');
    } finally {
      setBusyAction('');
    }
  }

  const memberLabel = (member: TripMemberRecord) => member.displayName || member.email || member.id;
  const activeCount = members.filter((m) => m.status === 'ACTIVE').length;
  const PanelTag = isPage ? 'section' : 'aside';
  const panelClass = isPage ? 'collab-card collab-page-panel' : 'collab-drawer';

  return (
    <PanelTag className={panelClass} aria-label="Trip group and permissions">
      <div className="collab-header">
        <div>
          <h2>{isPage ? 'Trip Members' : 'Group & Permissions'}</h2>
          <p className="collab-muted">
            {isPage ? (
              'Roles & collaborative itinerary access'
            ) : (
              <>
                {tripTitle ? `${tripTitle} · ` : ''}Your role:{' '}
                <strong>{currentRole[0] + currentRole.slice(1).toLowerCase()}</strong>
              </>
            )}
          </p>
        </div>
        {isPage ? (
          <span className="collab-count-chip">
            {loading ? 'Loading…' : `${activeCount} ${activeCount === 1 ? 'person' : 'people'}`}
          </span>
        ) : (
          onClose && (
            <button
              type="button"
              className="collab-btn-secondary"
              onClick={onClose}
              disabled={Boolean(busyAction)}
            >
              Close
            </button>
          )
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
      {loadError && (
        <div className="collab-error" role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            className="collab-btn-secondary"
            onClick={() => void loadCollaborationData()}
            disabled={loading}
          >
            Retry
          </button>
        </div>
      )}

      {!isOwner ? (
        <>
          <div className="collab-section">
            <p className="collab-muted">
              {currentRole === 'EDITOR'
                ? 'As an Editor, you can add, edit, and remove daily itinerary activities on this trip.'
                : 'As a Viewer, you have read-only access to this trip itinerary.'}
            </p>
            <p className="collab-muted">
              Only the Trip Owner can generate invitation codes, revoke invitations, or change
              member permissions.
            </p>
          </div>
          <section className="collab-section" aria-label="Trip members">
            <h3>Trip Members</h3>
            {loading ? (
              <p className="collab-muted" role="status">
                Loading group details…
              </p>
            ) : members.length > 0 ? (
              <ul className="collab-list" aria-label="Trip members list">
                {members.map((member) => {
                  const isInactive = member.status === 'INACTIVE';
                  const label = memberLabel(member);
                  return (
                    <li key={member.id} className="collab-item">
                      <div className="collab-item-top">
                        <div className={isPage ? 'collab-member-id' : undefined}>
                          {isPage && (
                            <span
                              className={`collab-avatar ${isInactive ? 'collab-avatar--inactive' : ''}`}
                              aria-hidden="true"
                            >
                              {initialsFor(label)}
                            </span>
                          )}
                          <div className="collab-member-copy">
                            <strong>{label}</strong>
                            {member.email && member.displayName && (
                              <span className="collab-muted">{member.email}</span>
                            )}
                          </div>
                        </div>
                        <span className={roleChipClass(member.role, isInactive)}>
                          {member.role} · {member.status}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="collab-muted">No trip members loaded yet.</p>
            )}
          </section>
        </>
      ) : (
        (() => {
          const inviteSection = (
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
                  <button
                    type="submit"
                    className="collab-btn-primary"
                    disabled={Boolean(busyAction)}
                  >
                    {busyAction === 'invite' ? 'Generating…' : 'Create Code'}
                  </button>
                </div>
              </form>

              {latestInvite && (
                <div
                  className="collab-code-box"
                  role="region"
                  aria-label="Generated invitation code"
                >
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
                    {new Date(latestInvite.expiresAt).toLocaleString('en', { timeZone: 'UTC' })} UTC
                    · Shown once only.
                  </span>
                </div>
              )}

              <div>
                <h4>Pending Invitations</h4>
                {loading ? (
                  <p className="collab-muted" role="status">
                    Loading group details…
                  </p>
                ) : pendingInvites.length > 0 ? (
                  <ul className="collab-list" aria-label="Pending invitations">
                    {pendingInvites.map((inv) => {
                      const sessionCode = createdCodes[inv.id];
                      return (
                        <li key={inv.id} className="collab-item">
                          <div className="collab-item-top">
                            <span>
                              <strong>{inv.email}</strong>
                              {sessionCode ? (
                                <>
                                  {' '}
                                  · <code>{sessionCode}</code>
                                </>
                              ) : null}
                            </span>
                            <span className="collab-badge">{inv.role}</span>
                          </div>
                          <span className="collab-muted">
                            Expires{' '}
                            {new Date(inv.expiresAt).toLocaleString('en', { timeZone: 'UTC' })} UTC
                          </span>
                          <div className="collab-actions">
                            {sessionCode && (
                              <button
                                type="button"
                                className="collab-btn-secondary"
                                onClick={() => void handleCopyCode(sessionCode)}
                              >
                                Copy Code
                              </button>
                            )}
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
                      );
                    })}
                  </ul>
                ) : (
                  <p className="collab-muted">No active pending invitations.</p>
                )}
              </div>
            </section>
          );

          const membersSection = (
            <section className="collab-section" aria-label="Manage member permissions">
              <h3>Member Permissions</h3>
              <p className="collab-muted">
                Switch companions between Editor and Viewer or remove active access. The sole Trip
                Owner cannot be demoted or removed.
              </p>

              {loading ? (
                <p className="collab-muted">Loading trip members…</p>
              ) : members.length > 0 ? (
                <ul className="collab-list" aria-label="Trip members">
                  {members.map((member) => {
                    const isSelfOwner = member.role === 'OWNER';
                    const isInactive = member.status === 'INACTIVE';
                    const isConfirming = confirmRemoveId === member.id;
                    const label = memberLabel(member);
                    return (
                      <li key={member.id} className="collab-item">
                        <div className="collab-item-top">
                          <div className={isPage ? 'collab-member-id' : undefined}>
                            {isPage && (
                              <span
                                className={`collab-avatar ${isInactive ? 'collab-avatar--inactive' : ''}`}
                                aria-hidden="true"
                              >
                                {initialsFor(label)}
                              </span>
                            )}
                            <div className="collab-member-copy">
                              <strong>{label}</strong>
                              {member.email && member.displayName && (
                                <div className="collab-muted">{member.email}</div>
                              )}
                            </div>
                          </div>
                          <span className={roleChipClass(member.role, isInactive)}>
                            {member.role} · {member.status}
                          </span>
                        </div>
                        {!isSelfOwner && !isInactive && (
                          <>
                            <div className="collab-actions">
                              <label className="collab-field" htmlFor={`member-role-${member.id}`}>
                                <span>Role</span>
                                <select
                                  id={`member-role-${member.id}`}
                                  aria-label={`Role for ${label}`}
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
                                onClick={() => {
                                  setErrorBanner('');
                                  setStatusBanner('');
                                  setConfirmRemoveId(member.id);
                                }}
                              >
                                {busyAction === `remove:${member.id}` ? 'Removing…' : 'Remove'}
                              </button>
                            </div>
                            {isConfirming && (
                              <div
                                className="collab-confirm"
                                role="region"
                                aria-label={`Confirm removal of ${label}`}
                              >
                                <p className="collab-muted">
                                  Remove <strong>{label}</strong> from this trip? They will
                                  immediately lose access and pending invitation codes for their
                                  email will be revoked. Historical records are preserved.
                                </p>
                                <div className="collab-actions">
                                  <button
                                    type="button"
                                    className="collab-btn-danger"
                                    disabled={Boolean(busyAction)}
                                    onClick={() => void handleDeactivateMember(member.id)}
                                  >
                                    {busyAction === `remove:${member.id}`
                                      ? 'Removing…'
                                      : 'Confirm Remove'}
                                  </button>
                                  <button
                                    type="button"
                                    className="collab-btn-secondary"
                                    disabled={Boolean(busyAction)}
                                    onClick={() => setConfirmRemoveId(null)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="collab-muted">No trip members found.</p>
              )}
            </section>
          );

          return isPage ? (
            <>
              {membersSection}
              {inviteSection}
            </>
          ) : (
            <>
              {inviteSection}
              {membersSection}
            </>
          );
        })()
      )}
    </PanelTag>
  );
}
