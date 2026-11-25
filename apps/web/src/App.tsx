import { useCallback, useEffect, useState } from 'react';
import { AccountCard } from './accounts/AccountCard';
import { Trips } from './Trips';
import { api, ApiFailure, post } from './api';
import type { User } from './api';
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
    [signingOut, setSigningOut] = useState(false);
  const expired = useCallback(() => {
    setUser(null);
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
  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await post('/v1/auth/logout', {});
      setFatal('');
      setUser(null);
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
      <section className="session-card" aria-label="Signed-in account">
        <a className="session-brand" href="/">
          ViVu.
        </a>
        <div>
          <strong>{user.displayName}</strong>
          <span>
            {user.email} · {user.role === 'ADMIN' ? 'Admin' : 'Traveler'}
          </span>
        </div>
        <button onClick={() => void logout()} disabled={signingOut}>
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </section>
      {fatal && (
        <p className="error session-error" role="alert">
          {fatal}
        </p>
      )}
      <Trips onExpired={expired} />
    </div>
  );
}
