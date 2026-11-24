import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiFailure, post } from '../api';
import type { User } from '../api';
import './accounts.css';

type Mode = 'login' | 'register' | 'verify' | 'credentials';
export function AccountCard({ onAuthenticated, notice = '', noticeIsError = false }: { onAuthenticated: (user: User) => void; notice?: string; noticeIsError?: boolean }) {
  const [mode, setMode] = useState<Mode>(location.pathname === '/register' ? 'register' : 'login');
  const [email, setEmail] = useState(''), [displayName, setDisplayName] = useState(''), [password, setPassword] = useState(''), [code, setCode] = useState('');
  const [remember, setRemember] = useState(false), [visible, setVisible] = useState(false), [busy, setBusy] = useState(false), [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState(noticeIsError ? notice : ''), [success, setSuccess] = useState(noticeIsError ? '' : notice), [fields, setFields] = useState<Record<string, string>>({});
  const [options, setOptions] = useState({ googleEnabled: false, emailPreview: false }); const working = useRef(false);
  useEffect(() => { let active = true; api<typeof options>('/v1/auth/options').then(value => { if (active) setOptions(value); }).catch(() => undefined); return () => { active = false; }; }, []);
  useEffect(() => { if (!cooldown) return; const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000); return () => clearTimeout(timer); }, [cooldown]);
  function changeMode(next: Mode) { setMode(next); setError(''); setSuccess(''); setFields({}); setCode(''); history.replaceState(null, '', next === 'register' ? '/register' : '/login'); }
  async function run(action: () => Promise<void>) {
    if (working.current) return; working.current = true; setBusy(true); setError(''); setSuccess(''); setFields({});
    try { await action(); }
    catch (failure) {
      const problem = failure instanceof ApiFailure ? failure : new ApiFailure(0, 'NETWORK_ERROR', 'We could not complete this request. Please try again.');
      setError(problem.message); setFields(problem.fieldErrors);
      if (problem.retryAfter) setCooldown(problem.retryAfter);
      if (['EMAIL_DELIVERY_FAILED','VERIFICATION_REPLACED'].includes(problem.code)) { setMode('verify'); setPassword(''); setCooldown(value => value || 60); }
      if (problem.code === 'SIGNUP_PROOF_REQUIRED') { setMode('register'); setPassword(''); setCode(''); }
    } finally { working.current = false; setBusy(false); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      if (mode === 'register') {
        await post('/v1/auth/registration/start', {email});
        setPassword(''); setMode('verify'); setCooldown(60); setSuccess('Use the newest code to verify your email before creating an account.');
      } else if (mode === 'verify') {
        await post('/v1/auth/verify-email', {email,code}); setMode('credentials'); setCode(''); setSuccess('Email verified. Choose your details within 10 minutes.');
      } else if (mode === 'credentials') {
        const user=await post<User>('/v1/auth/register', {displayName,email,password});
        setEmail(user.email); setPassword(''); setMode('login'); setSuccess('Account created. You can now sign in.'); history.replaceState(null,'','/login');
      } else {
        const user = await post<User>('/v1/auth/login', { email, password, rememberMe: remember }); setPassword(''); onAuthenticated(user);
      }
    });
  }
  function google() { void run(async () => { const result = await post<{ url: string }>('/v1/auth/google/start', { rememberMe: remember }); if (new URL(result.url).origin !== 'https://accounts.google.com') throw new Error('Invalid Google destination'); location.assign(result.url); }); }
  const title = mode === 'credentials' ? 'Make it yours' : mode === 'register' ? 'A world of plans awaits' : mode === 'verify' ? 'Check your inbox' : 'Welcome back';
  return <main className="auth-page">
    <aside className="brand-panel" aria-label="ViVu travel inspiration">
      <div className="brand-wordmark"><svg viewBox="0 0 36 36" aria-hidden="true"><path d="M4 27 14 7l6 12 5-9 8 17M10 27l6-10 5 10" /></svg><span>ViVu<span className="brand-dot">.</span></span></div>
      <div className="brand-story"><p className="brand-kicker">LESS SCROLLING. MORE GOING.</p><h2>Go somewhere<br />worth remembering.</h2><p>Find your places. Make your plans.<br />Leave room for a little wonder.</p></div>
      <div className="brand-foot"><span>YOUR JOURNEY, YOUR WAY</span><span>Da Nang, Vietnam ↗</span></div>
    </aside>
    <section className="form-panel"><div className="account-form-wrap">
      <nav className="account-tabs" aria-label="Account access"><button type="button" disabled={busy} aria-current={mode === 'login' ? 'page' : undefined} onClick={() => changeMode('login')}>Log in</button><button type="button" disabled={busy} aria-current={mode !== 'login' ? 'page' : undefined} onClick={() => changeMode('register')}>Create account</button></nav>
      <p className="account-eyebrow">{mode === 'verify' ? 'VERIFY YOUR EMAIL' : 'LET THE JOURNEY BEGIN'}</p><h1>{title}</h1>
      <p className="account-intro">{mode === 'credentials' ? 'Your email is verified. Choose a name and password to finish.' : mode === 'register' ? 'First, verify your email. Then choose your name and password.' : mode === 'verify' ? 'Enter the six-digit code for your email address. Codes expire after 10 minutes.' : 'Sign in to pick up where your plans left off.'}</p>
      {error && <div className="account-message error-message" role="alert">{error}</div>}
      {success && <div className="account-message success-message" role="status">{success}</div>}
      <form className="account-form" onSubmit={submit}>
        {mode === 'credentials' && <div className="account-field"><label htmlFor="account-name">Display name</label><input id="account-name" autoComplete="nickname" required value={displayName} onChange={event => setDisplayName(event.target.value)} aria-invalid={Boolean(fields.displayName)} aria-describedby="name-note" placeholder="What should we call you?" /><small id="name-note" className={fields.displayName ? 'field-error' : ''}>{fields.displayName || '3–30 characters.'}</small></div>}
        <div className="account-field"><label htmlFor="account-email">Email address</label><input id="account-email" type="email" readOnly={mode === 'credentials'} autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} aria-invalid={Boolean(fields.email)} aria-describedby={fields.email ? 'email-note' : undefined} placeholder="you@example.com" />{fields.email && <small id="email-note" className="field-error">{fields.email}</small>}</div>
        {mode === 'verify' ? <div className="account-field"><label htmlFor="verification-code">Verification code</label><input className="verification-code" id="verification-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value)} placeholder="000000" aria-invalid={Boolean(fields.code)} />{fields.code && <small className="field-error">{fields.code}</small>}</div> : mode !== 'register' && <div className="account-field"><label htmlFor="account-password">Password</label><div className="password-field"><input id="account-password" type={visible ? 'text' : 'password'} autoComplete={mode === 'credentials' ? 'new-password' : 'current-password'} required value={password} onChange={event => setPassword(event.target.value)} aria-invalid={Boolean(fields.password)} aria-describedby={mode === 'credentials' || fields.password ? 'password-note' : undefined} placeholder={mode === 'credentials' ? 'Make it memorable, make it yours' : 'Enter your password'} /><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)}>{visible ? 'Hide' : 'Show'}</button></div>{(mode === 'credentials' || fields.password) && <small id="password-note" className={fields.password ? 'field-error' : ''}>{fields.password || '15–128 characters, including an uppercase letter, number and symbol.'}</small>}</div>}
        {mode === 'login' && <div className="account-options"><label className="remember"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />Remember me</label><button className="account-link" type="button" disabled={busy} onClick={() => changeMode('verify')}>Verify an email</button></div>}
        <button className="account-primary" disabled={busy} type="submit">{busy ? 'Please wait…' : mode === 'credentials' ? 'Create my account' : mode === 'register' ? 'Send verification code' : mode === 'verify' ? 'Verify email' : 'Sign in'}<span aria-hidden="true">→</span></button>
      </form>
      {mode === 'verify' ? <>
        {options.emailPreview && <div className="preview-note"><strong>Development email preview</strong><span>No email was sent. Read the code from your private local preview inbox.</span></div>}
        <p className="account-bottom">No code yet? <button className="account-link" disabled={busy || cooldown > 0} onClick={() => { void run(async () => { await post('/v1/auth/verification/resend', { email }); setCode(''); setCooldown(60); setSuccess('A new code has been requested. Use the newest code.'); }); }}>{cooldown ? `Resend in ${cooldown}s` : 'Resend code'}</button></p>
        <button className="account-link back-link" disabled={busy} onClick={() => changeMode('login')}>← Back to sign in</button>
      </> : <><div className="account-divider"><span />or continue with<span /></div><button className="google-button" type="button" disabled={busy || !options.googleEnabled} onClick={google}><span className="google-mark" aria-hidden="true">G</span>Continue with Google</button>{!options.googleEnabled && <p className="provider-note">Google sign-in is currently unavailable. You can use email instead.</p>}<p className="account-bottom">{mode !== 'login' ? 'Already have an account?' : 'New around here?'} <button className="account-link" disabled={busy} onClick={() => changeMode(mode !== 'login' ? 'login' : 'register')}>{mode !== 'login' ? 'Sign in instead' : 'Create an account'}</button></p></>}
      <p className="account-footer">A little planning. A world of possibility.</p>
    </div></section>
  </main>;
}
