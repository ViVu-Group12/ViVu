import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountCard } from './accounts/AccountCard';
import { Trips } from './Trips';
import { clearUserAssistantChats } from './discovery/chatStorage';
import { api, ApiFailure, post } from './api';
import type { User } from './api';
import './profile-name.css';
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
    [nameError, setNameError] = useState('');
  const nameDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!editingName) return;
    const previousFocus = document.activeElement;
    nameDialog.current?.showModal();
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [editingName]);
  function cancelName() {
    if (savingName) return;
    setEditingName(false);
    setNameError('');
  }
  const expired = useCallback(() => {
    setUser((current) => {
      clearUserAssistantChats(current?.id);
      return null;
    });
    setEditingName(false);
    setNotice('Your session expired. Please sign in again.');
  }, []);
  const refreshUser = useCallback(async () => {
    try {
      setUser(await api<User>('/v1/me'));
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) expired();
    }
  }, [expired]);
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
    if (signingOut || savingName) return;
    setSigningOut(true);
    try {
      await post('/v1/auth/logout', {});
      clearUserAssistantChats(user?.id);
      setFatal('');
      setUser(null);
      setEditingName(false);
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
  return (
    <div className="trip-shell">
      <Trips
        user={user}
        onExpired={expired}
        onRefreshUser={refreshUser}
        onLogout={() => void logout()}
        signingOut={signingOut}
        accountError={fatal}
        onEditName={() => {
          if (signingOut) return;
          setDisplayName(user.displayName);
          setNameError('');
          setEditingName(true);
        }}
      />
      {editingName && (
        <dialog
          ref={nameDialog}
          className="profile-name-dialog"
          aria-labelledby="profile-name-title"
          aria-modal="true"
          onCancel={(event) => {
            event.preventDefault();
            cancelName();
          }}
        >
          <h2 id="profile-name-title">Edit display name</h2>
          <form className="profile-form" aria-label="Edit display name" onSubmit={saveName}>
            <label htmlFor="display-name">Display name</label>
            <input
              id="display-name"
              value={displayName}
              required
              autoFocus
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
                onClick={cancelName}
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
        </dialog>
      )}
    </div>
  );
}
