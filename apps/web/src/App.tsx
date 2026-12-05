import { useCallback, useEffect, useState } from 'react';
import { AccountCard } from './accounts/AccountCard';
import { Trips } from './Trips';
import { api, ApiFailure, post } from './api';
import type { User } from './api';
import { formatRoleLabel, resolveWorkspaceAccess } from './sprint3/api';
import type { WorkspaceId } from './sprint3/api';
const callbackMessages: Record<string, string> = {
  cancelled: 'Google sign-in was cancelled. You can try again.',
  identity_conflict: 'This email already has an account. Sign in using its existing method.',
  invalid_flow: 'Google sign-in expired or could not be verified. Please start again.',
  unavailable: 'Google sign-in is unavailable. Please use email sign-in.',
};
const callbackKey = new URLSearchParams(location.search).get('google_error') || '';
const callbackNotice = Object.hasOwn(callbackMessages, callbackKey)
  ? callbackMessages[callbackKey]
  : '';
export function App() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [fatal, setFatal] = useState(''),
    [notice, setNotice] = useState(callbackNotice),
    [signingOut, setSigningOut] = useState(false),
    [editingName, setEditingName] = useState(false),
    [displayName, setDisplayName] = useState(''),
    [savingName, setSavingName] = useState(false),
    [nameError, setNameError] = useState(''),
    [workspace, setWorkspace] = useState<WorkspaceId>('trips');
  const expired = useCallback(() => {
    setUser(null);
    setEditingName(false);
    setWorkspace('trips');
    setNotice('Your session expired. Please sign in again.');
  }, []);
  async function restore() {
    setLoading(true);
    setFatal('');
    try {
      setUser(await api<User>('/v1/me'));
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) setUser(null);
      else setFatal(error instanceof Error ? error.message : 'We could not reconnect.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void restore();
    if (location.search) history.replaceState(null, '', location.pathname);
  }, []);
  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    if (savingName) return;
    setSavingName(true);
    setNameError('');
    try {
      setUser(
        await api<User>('/v1/me', {
          method: 'PATCH',
          body: JSON.stringify({ displayName }),
        }),
      );
      setEditingName(false);
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) expired();
      else
        setNameError(
          error instanceof ApiFailure
            ? error.fieldErrors.displayName || error.message
            : 'We could not update your name. Please try again.',
        );
    } finally {
      setSavingName(false);
    }
  }
  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await post('/v1/auth/logout', {});
      setFatal('');
      setUser(null);
      setEditingName(false);
      setWorkspace('trips');
      setNotice('You have been signed out.');
      history.replaceState(null, '', '/login');
    } catch (error) {
      setFatal((error as Error).message);
    } finally {
      setSigningOut(false);
    }
  }
  if (loading)
    return (
      <div className="session-loading" role="status">
        <strong>ViVu.</strong>
        <p>Restoring your session…</p>
      </div>
    );
  if (fatal && !user)
    return (
      <div className="session-loading">
        <strong>ViVu.</strong>
        <p role="alert">{fatal}</p>
        <button onClick={() => void restore()}>Try again</button>
      </div>
    );
  if (!user)
    return (
      <AccountCard
        onAuthenticated={(value) => {
          setUser(value);
          setNotice('');
          history.replaceState(null, '', '/');
        }}
        notice={notice}
        noticeIsError={Boolean(callbackNotice && notice === callbackNotice)}
      />
    );
  const access = resolveWorkspaceAccess(user);
  const navItems: { id: WorkspaceId; label: string }[] = [
    ...(access.trips ? [{ id: 'trips' as const, label: 'Trips' }] : []),
    ...(access.reviews ? [{ id: 'reviews' as const, label: 'Reviews' }] : []),
    ...(access.provider ? [{ id: 'provider' as const, label: 'Provider' }] : []),
    ...(access.admin ? [{ id: 'admin' as const, label: 'Admin' }] : []),
  ];
  const activeWorkspace: WorkspaceId = access[workspace] ? workspace : (navItems[0]?.id ?? 'trips');
  return (
    <div className="trip-shell">
      <section className="session-card" aria-label="Signed-in account">
        <a className="session-brand" href="/">
          ViVu.
        </a>
        <div>
          {editingName ? (
            <form className="profile-form" aria-label="Edit display name" onSubmit={saveName}>
              <label htmlFor="display-name">Display name</label>
              <input
                id="display-name"
                value={displayName}
                required
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'name-error' : undefined}
                disabled={savingName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
              <div className="actions">
                <button disabled={savingName || signingOut}>
                  {savingName ? 'Saving…' : 'Save name'}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={savingName}
                  onClick={() => {
                    setEditingName(false);
                    setNameError('');
                  }}
                >
                  Cancel
                </button>
              </div>
              {nameError && (
                <p id="name-error" className="error" role="alert">
                  {nameError}
                </p>
              )}
            </form>
          ) : (
            <>
              <strong>{user.displayName}</strong>
              <button
                className="text"
                disabled={signingOut}
                onClick={() => {
                  setDisplayName(user.displayName);
                  setNameError('');
                  setEditingName(true);
                }}
              >
                Edit display name
              </button>
            </>
          )}
          <span>
            {user.email} · {formatRoleLabel(user.role)}
          </span>
        </div>
        <button onClick={() => void logout()} disabled={signingOut || savingName}>
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </section>
      <nav className="workspace-nav" aria-label="Workspace navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activeWorkspace === item.id ? 'workspace-tab active' : 'workspace-tab'}
            aria-current={activeWorkspace === item.id ? 'page' : undefined}
            onClick={() => setWorkspace(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {fatal && (
        <p className="error session-error" role="alert">
          {fatal}
        </p>
      )}
      {activeWorkspace === 'trips' && <Trips onExpired={expired} />}
      {activeWorkspace === 'reviews' && (
        <main className="workspace-shell">
          <section className="panel" aria-label="Reviews and summaries">
            <p className="eyebrow">Traveler discovery</p>
            <h2>Reviews &amp; Summaries</h2>
            <p>
              Optional review submission, public ratings, and evidence-linked review summaries will
              be wired here in Slice 2.
            </p>
          </section>
        </main>
      )}
      {activeWorkspace === 'provider' && (
        <main className="workspace-shell">
          <section className="panel" aria-label="Provider workspace">
            <p className="eyebrow">Provider onboarding</p>
            <h2>Provider Workspace</h2>
            <p>
              Owned provider profile drafts, restaurant menus, hotel nightly rates, and approval
              status tracking will be wired here in Slice 3.
            </p>
          </section>
        </main>
      )}
      {activeWorkspace === 'admin' && (
        <main className="workspace-shell">
          <section className="panel" aria-label="Admin moderation dashboard">
            <p className="eyebrow">Administration</p>
            <h2>Admin Approval &amp; Moderation Dashboard</h2>
            <p>
              Pending provider profile approvals, service listing queues, review moderation, and
              decision history will be wired here in Slice 3.
            </p>
          </section>
        </main>
      )}
    </div>
  );
}
