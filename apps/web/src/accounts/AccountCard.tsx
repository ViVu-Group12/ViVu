import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiFailure, post } from '../api';
import type { User } from '../api';
import { useI18n } from '../i18n/useI18n';
import { AuthBrand } from './AuthBrand';
import globe from '../assets/auth/globe.svg';
import googleIcon from '../assets/auth/google.svg';
import eye from '../assets/auth/eye.svg';
import check from '../assets/auth/check.svg';
import arrow from '../assets/auth/arrow-right.svg';
import './accounts.css';

type Mode = 'login' | 'register' | 'verify' | 'credentials';
export function AccountCard({
  onAuthenticated,
  notice = '',
  noticeIsError = false,
}: {
  onAuthenticated: (user: User) => void;
  notice?: string;
  noticeIsError?: boolean;
}) {
  const { language, toggleLanguage, pick } = useI18n();
  const languageAction = language === 'en' ? 'Switch to Tiếng Việt' : 'Switch to English';
  const [mode, setMode] = useState<Mode>(location.pathname === '/register' ? 'register' : 'login');
  const [email, setEmail] = useState(''),
    [displayName, setDisplayName] = useState(''),
    [password, setPassword] = useState(''),
    [code, setCode] = useState('');
  const [remember, setRemember] = useState(false),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState(noticeIsError ? notice : ''),
    [success, setSuccess] = useState(noticeIsError ? '' : notice),
    [fields, setFields] = useState<Record<string, string>>({});
  const [options, setOptions] = useState({ googleEnabled: false, emailPreview: false });
  const working = useRef(false);
  useEffect(() => {
    let active = true;
    api<typeof options>('/v1/auth/options')
      .then((value) => {
        if (active) setOptions(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  function changeMode(next: Mode) {
    setMode(next);
    setError('');
    setSuccess('');
    setFields({});
    setCode('');
    history.replaceState(null, '', next === 'register' ? '/register' : '/login');
  }
  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    setSuccess('');
    setFields({});
    try {
      await action();
    } catch (failure) {
      const problem =
        failure instanceof ApiFailure
          ? failure
          : new ApiFailure(
              0,
              'NETWORK_ERROR',
              'We could not complete this request. Please try again.',
            );
      setError(problem.message);
      setFields(problem.fieldErrors);
      if (problem.retryAfter) setCooldown(problem.retryAfter);
      if (['EMAIL_DELIVERY_FAILED', 'VERIFICATION_REPLACED'].includes(problem.code)) {
        setMode('verify');
        setPassword('');
        setCooldown((value) => value || 60);
      }
      if (['EMAIL_EXISTS', 'EMAIL_DOMAIN_INVALID'].includes(problem.code)) {
        setMode('register');
        setCode('');
        setPassword('');
        setCooldown(0);
        history.replaceState(null, '', '/register');
      }
      if (problem.code === 'SIGNUP_PROOF_REQUIRED') {
        setMode('register');
        setPassword('');
        setCode('');
      }
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      if (mode === 'register') {
        await post('/v1/auth/registration/start', { email });
        setPassword('');
        setMode('verify');
        setCooldown(60);
        setSuccess(
          pick(
            'Use the newest code to verify your email before creating an account.',
            'Hãy dùng mã mới nhất để xác minh email trước khi tạo tài khoản.',
          ),
        );
      } else if (mode === 'verify') {
        await post('/v1/auth/verify-email', { email, code });
        setMode('credentials');
        setCode('');
        setSuccess(
          pick(
            'Email verified. Choose your details within 10 minutes.',
            'Đã xác minh email. Hoàn tất thông tin tài khoản trong vòng 10 phút.',
          ),
        );
      } else if (mode === 'credentials') {
        const user = await post<User>('/v1/auth/register', { displayName, email, password });
        setEmail(user.email);
        setPassword('');
        setMode('login');
        setSuccess(
          pick(
            'Account created. You can now sign in.',
            'Đã tạo tài khoản. Bạn có thể đăng nhập ngay bây giờ.',
          ),
        );
        history.replaceState(null, '', '/login');
      } else {
        const user = await post<User>('/v1/auth/login', { email, password, rememberMe: remember });
        setPassword('');
        onAuthenticated(user);
      }
    });
  }
  function google() {
    void run(async () => {
      const result = await post<{ url: string }>('/v1/auth/google/start', { rememberMe: remember });
      if (new URL(result.url).origin !== 'https://accounts.google.com')
        throw new Error('Invalid Google destination');
      location.assign(result.url);
    });
  }
  const signup = mode !== 'login';
  const title =
    mode === 'verify'
      ? pick('Check your inbox', 'Kiểm tra hộp thư')
      : signup
        ? pick('Create your account', 'Tạo tài khoản của bạn')
        : pick('Welcome back', 'Chào mừng trở lại');
  const requirements = [
    Array.from(password).length >= 15 && Array.from(password).length <= 128,
    /\p{Lu}/u.test(password),
    /\p{Nd}/u.test(password) && /[\p{P}\p{S}]/u.test(password),
  ];
  const completed = requirements.filter(Boolean).length;
  return (
    <main
      className={`auth-page ${signup ? 'auth-signup' : 'auth-login'}`}
      data-mode={mode}
      lang={language}
    >
      <AuthBrand signup={signup} />
      <section className="form-panel">
        <div className="auth-utility">
          <button
            type="button"
            className="auth-language"
            aria-label={languageAction}
            title={languageAction}
            onClick={toggleLanguage}
          >
            <img src={globe} alt="" />
            {language.toUpperCase()}
          </button>
          <span className="utility-divider" />
          <span className="utility-account">
            <span>
              {signup
                ? pick('Already have an account?', 'Đã có tài khoản?')
                : pick("Don't have an account?", 'Chưa có tài khoản?')}
            </span>
            <button
              className="account-link"
              type="button"
              disabled={busy}
              onClick={() => changeMode(signup ? 'login' : 'register')}
            >
              {signup ? pick('Sign In', 'Đăng nhập') : pick('Sign Up', 'Đăng ký')}
            </button>
          </span>
        </div>
        <div className="account-form-wrap auth-card">
          <header className="auth-card-header">
            <h1>{title}</h1>
            <p>
              {mode === 'verify'
                ? pick(
                    'Enter the six-digit code for your email address. Codes expire after 10 minutes.',
                    'Nhập mã 6 chữ số đã gửi tới email của bạn. Mã hết hạn sau 10 phút.',
                  )
                : mode === 'credentials'
                  ? pick(
                      'Your email is verified. Choose your name and password to finish.',
                      'Email đã được xác minh. Nhập tên hiển thị và mật khẩu để hoàn tất.',
                    )
                  : signup
                    ? pick(
                        'Register your ViVu traveler account to discover places & plan trips.',
                        'Đăng ký tài khoản du khách ViVu để khám phá địa điểm và lập kế hoạch chuyến đi.',
                      )
                    : pick(
                        'Sign in to access your saved places and group trips.',
                        'Đăng nhập để truy cập địa điểm đã lưu và chuyến đi nhóm của bạn.',
                      )}
            </p>
          </header>
          {mode !== 'verify' && (
            <>
              <div className="provider-section">
                <button
                  className="google-button"
                  type="button"
                  disabled={busy || !options.googleEnabled}
                  onClick={google}
                >
                  <img src={googleIcon} alt="" />
                  {signup
                    ? pick('Sign up with Google', 'Đăng ký với Google')
                    : pick('Continue with Google', 'Tiếp tục với Google')}
                </button>
                {!options.googleEnabled && (
                  <p className="provider-note">
                    {pick(
                      'Google sign-in is currently unavailable. You can use email instead.',
                      'Đăng nhập bằng Google hiện chưa khả dụng. Bạn có thể dùng email thay thế.',
                    )}
                  </p>
                )}
              </div>
              <div className="account-divider">
                <span />
                {signup
                  ? pick('or register with email', 'hoặc đăng ký bằng email')
                  : pick('or sign in with email', 'hoặc đăng nhập bằng email')}
                <span />
              </div>
            </>
          )}
          {error && (
            <div className="account-message error-message" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="account-message success-message" role="status">
              {success}
            </div>
          )}
          <form className="account-form" onSubmit={submit}>
            {mode === 'credentials' && (
              <div className="account-field">
                <label htmlFor="account-name">{pick('Display name', 'Tên hiển thị')}</label>
                <input
                  id="account-name"
                  autoComplete="nickname"
                  required
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  aria-invalid={Boolean(fields.displayName)}
                  aria-describedby={fields.displayName ? 'name-note' : undefined}
                  title={pick('3–30 characters', '3–30 ký tự')}
                  placeholder={pick('Your name', 'Tên của bạn')}
                />
                {fields.displayName && (
                  <small id="name-note" className="field-error">
                    {fields.displayName}
                  </small>
                )}
              </div>
            )}
            <div className="account-field">
              <label htmlFor="account-email">{pick('Email address', 'Địa chỉ email')}</label>
              <input
                id="account-email"
                type="email"
                readOnly={mode === 'credentials' || mode === 'verify'}
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(fields.email)}
                aria-describedby={fields.email ? 'email-note' : undefined}
                placeholder="you@example.com"
              />
              {fields.email && (
                <small id="email-note" className="field-error">
                  {fields.email}
                </small>
              )}
            </div>
            {mode === 'verify' ? (
              <div className="account-field">
                <label htmlFor="verification-code">
                  {pick('Verification code', 'Mã xác minh')}
                </label>
                <input
                  className="verification-code"
                  id="verification-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  aria-invalid={Boolean(fields.code)}
                  aria-describedby={fields.code ? 'code-note' : undefined}
                />
                {fields.code && (
                  <small id="code-note" className="field-error">
                    {fields.code}
                  </small>
                )}
              </div>
            ) : (
              mode !== 'register' && (
                <div className="account-field">
                  <div className="password-label">
                    <label htmlFor="account-password">{pick('Password', 'Mật khẩu')}</label>
                    {mode === 'login' && (
                      <button
                        className="password-reset"
                        type="button"
                        disabled
                        title={pick(
                          'Password reset is not available yet',
                          'Tính năng đặt lại mật khẩu hiện chưa khả dụng',
                        )}
                      >
                        {pick('Forgot password?', 'Quên mật khẩu?')}
                      </button>
                    )}
                  </div>
                  <div className="password-field">
                    <input
                      id="account-password"
                      type={visible ? 'text' : 'password'}
                      autoComplete={mode === 'credentials' ? 'new-password' : 'current-password'}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      aria-invalid={Boolean(fields.password)}
                      aria-describedby={
                        mode === 'credentials' || fields.password ? 'password-note' : undefined
                      }
                      placeholder={
                        mode === 'credentials'
                          ? pick('Choose your password', 'Chọn mật khẩu của bạn')
                          : pick('Enter your password', 'Nhập mật khẩu của bạn')
                      }
                    />
                    <button
                      type="button"
                      aria-label={
                        visible
                          ? pick('Hide password', 'Ẩn mật khẩu')
                          : pick('Show password', 'Hiện mật khẩu')
                      }
                      aria-pressed={visible}
                      onClick={() => setVisible((value) => !value)}
                    >
                      <img src={eye} alt="" />
                    </button>
                  </div>
                  {mode === 'credentials' && (
                    <div
                      className="password-requirements"
                      aria-label={pick(
                        'Password requirement completion',
                        'Mức độ đáp ứng yêu cầu mật khẩu',
                      )}
                    >
                      <span className="requirement-bars">
                        {requirements.map((met, index) => (
                          <span key={index} className={met ? 'met' : ''} />
                        ))}
                      </span>
                      <small>
                        {completed === 3
                          ? pick('Meets requirements', 'Đạt yêu cầu')
                          : pick(`${completed}/3 requirements`, `${completed}/3 yêu cầu`)}
                      </small>
                    </div>
                  )}
                  {(mode === 'credentials' || fields.password) && (
                    <small id="password-note" className={fields.password ? 'field-error' : ''}>
                      {fields.password ||
                        pick(
                          '15–128 characters, including an uppercase letter, number and symbol.',
                          '15–128 ký tự, gồm ít nhất một chữ hoa, một chữ số và một ký tự đặc biệt.',
                        )}
                    </small>
                  )}
                </div>
              )
            )}
            {mode === 'login' && (
              <label className="remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span className="remember-box" aria-hidden="true">
                  <img src={check} alt="" />
                </span>
                <span>
                  {pick('Keep me signed in for 30 days', 'Duy trì đăng nhập trong 30 ngày')}
                </span>
              </label>
            )}
            <button className="account-primary" disabled={busy} type="submit">
              {busy
                ? pick('Please wait…', 'Vui lòng chờ…')
                : mode === 'credentials'
                  ? pick('Create Account', 'Tạo tài khoản')
                  : mode === 'register'
                    ? pick('Send verification code', 'Gửi mã xác minh')
                    : mode === 'verify'
                      ? pick('Verify email', 'Xác minh email')
                      : pick('Sign In', 'Đăng nhập')}
              <img src={arrow} alt="" />
            </button>
          </form>
          {mode === 'verify' ? (
            <>
              {options.emailPreview && (
                <div className="preview-note">
                  <strong>{pick('Development email preview', 'Xem trước email phát triển')}</strong>
                  <span>
                    {pick(
                      'No email was sent. Read the code from your private local preview inbox.',
                      'Không có email thật nào được gửi. Hãy đọc mã từ hộp thư xem trước cục bộ.',
                    )}
                  </span>
                </div>
              )}
              <p className="account-bottom">
                {pick('No code yet?', 'Chưa nhận được mã?')}{' '}
                <button
                  className="account-link"
                  type="button"
                  disabled={busy || cooldown > 0}
                  onClick={() => {
                    void run(async () => {
                      await post('/v1/auth/verification/resend', { email });
                      setCode('');
                      setCooldown(60);
                      setSuccess(
                        pick(
                          'A new code has been requested. Use the newest code.',
                          'Đã yêu cầu mã mới. Hãy sử dụng mã mới nhất.',
                        ),
                      );
                    });
                  }}
                >
                  {cooldown
                    ? pick(`Resend in ${cooldown}s`, `Gửi lại sau ${cooldown}s`)
                    : pick('Resend code', 'Gửi lại mã')}
                </button>
              </p>
              <button
                className="account-link back-link"
                type="button"
                disabled={busy}
                onClick={() => changeMode('register')}
              >
                {pick('← Change email', '← Đổi email')}
              </button>
            </>
          ) : (
            <p className="account-bottom">
              {signup
                ? pick('Already have an account?', 'Đã có tài khoản?')
                : pick('New to ViVu?', 'Mới dùng ViVu?')}{' '}
              <button
                className="account-link"
                type="button"
                disabled={busy}
                onClick={() => changeMode(signup ? 'login' : 'register')}
              >
                {signup
                  ? pick('Sign In', 'Đăng nhập')
                  : pick('Create a free account', 'Tạo tài khoản miễn phí')}
              </button>
            </p>
          )}
        </div>
        {mode === 'login' && (
          <button
            className="account-link verification-recovery"
            type="button"
            disabled={busy}
            onClick={() => changeMode('register')}
          >
            {pick('Verify an email', 'Xác minh email')}
          </button>
        )}
      </section>
    </main>
  );
}
