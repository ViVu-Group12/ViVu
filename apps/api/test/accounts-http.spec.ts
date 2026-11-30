import { beforeAll, afterAll, beforeEach, it, expect } from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { SessionService } from '../src/accounts/sessions.js';
import { MAILER, GOOGLE_PROVIDER, EMAIL_DOMAIN } from '../src/accounts/accounts.module.js';
import { AccountError } from '../src/accounts/errors.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('PostgreSQL integration', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>,
    app: INestApplication,
    second: INestApplication,
    base: string,
    secondBase: string;
  const origin = 'http://127.0.0.1:5173',
    password = 'Travel Safely!2026';
  let messages: { code: string }[] = [];
  let domainFailure: AccountError | undefined;
  const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-Vivu-Request': '1' };
  async function createServer() {
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({
        pool: fixture.pool,
        transaction: db.transaction.bind(db),
        orm: db.orm,
        ormTransaction: db.ormTransaction.bind(db),
      })
      .overrideProvider(MAILER)
      .useValue({
        async send(message: { code: string }) {
          messages.push(message);
        },
      })
      .overrideProvider(EMAIL_DOMAIN)
      .useValue({
        async check() {
          if (domainFailure) throw domainFailure;
        },
      })
      .overrideProvider(GOOGLE_PROVIDER)
      .useValue({
        enabled: true,
        authorizationUrl: ({ state }: { state: string }) =>
          `https://accounts.google.com/auth?state=${state}`,
        async exchange() {
          return {
            subject: 'http-google-subject',
            email: 'http-google@example.com',
            displayName: 'Google Traveler',
          };
        },
      })
      .compile();
    const server = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(server);
    await server.listen(0, '127.0.0.1');
    return server;
  }
  beforeAll(async () => {
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    app = await createServer();
    second = await createServer();
    base = await app.getUrl();
    secondBase = await second.getUrl();
  });
  afterAll(async () => {
    await app?.close();
    await second?.close();
    await fixture?.close();
  });
  beforeEach(async () => {
    await fixture.pool.query(
      'truncate users,auth_rate_limits,google_auth_flows,signup_states,signup_dispatches,signup_proofs cascade',
    );
    messages = [];
    domainFailure = undefined;
  });
  async function request(
    path: string,
    body?: unknown,
    cookie?: string,
    method = 'POST',
    target = base,
    extra: Record<string, string> = {},
  ) {
    return fetch(`${target}${path}`, {
      method,
      redirect: 'manual',
      headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}), ...extra },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  }
  async function signedIn() {
    expect(
      (await request('/api/v1/auth/registration/start', { email: 'http@example.com' })).status,
    ).toBe(200);
    const verified = await request('/api/v1/auth/verify-email', {
      email: 'http@example.com',
      code: messages.at(-1)!.code,
    });
    expect(verified.status).toBe(200);
    expect(await verified.json()).toEqual({ verified: true });
    const proof = verified.headers.getSetCookie()[0];
    expect(proof).toContain('HttpOnly');
    expect(proof).toContain('Max-Age=600');
    const registration = await request(
      '/api/v1/auth/register',
      { displayName: 'Traveler', email: 'http@example.com', password },
      proof.split(';')[0],
    );
    expect(registration.status).toBe(201);
    expect(registration.headers.get('set-cookie')).not.toContain('vivu.sid');
    const login = await request('/api/v1/auth/login', { email: 'http@example.com', password });
    expect(login.status).toBe(200);
    const cookie = login.headers.getSetCookie()[0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/api');
    expect(cookie).not.toContain('Max-Age');
    const user = await login.json();
    expect(Object.keys(user).sort()).toEqual(['displayName', 'email', 'id', 'role']);
    return { cookie: cookie.split(';')[0], user };
  }
  it.each([400, 503])(
    'returns domain failure %s without mail, cookies or signup reservations',
    async (status) => {
      const code = status === 400 ? 'EMAIL_DOMAIN_INVALID' : 'EMAIL_DOMAIN_UNAVAILABLE';
      domainFailure = new AccountError(
        status,
        code,
        'Check your email domain.',
        status === 400 ? { email: 'Invalid domain' } : undefined,
      );
      const response = await request('/api/v1/auth/registration/start', {
        email: 'person@example.com',
      });
      expect(response.status).toBe(status);
      expect(await response.json()).toMatchObject({ code });
      expect(response.headers.get('set-cookie')).toBeNull();
      expect(messages).toHaveLength(0);
      for (const table of ['signup_states', 'signup_dispatches', 'signup_proofs', 'users'])
        expect((await fixture.pool.query(`select * from ${table}`)).rowCount).toBe(0);
    },
  );
  it('runs register/verify/login/profile/logout across API instances without exposing tokens', async () => {
    const { cookie, user } = await signedIn();
    const profile = await request('/api/v1/me', undefined, cookie, 'GET', secondBase);
    expect(profile.status).toBe(200);
    expect(await profile.json()).toEqual(user);
    const forbidden = await request(
      '/api/v1/me',
      { displayName: 'Changed Name', role: 'ADMIN' },
      cookie,
      'PATCH',
    );
    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toMatchObject({
      code: 'ROLE_FORBIDDEN',
      fieldErrors: { role: expect.any(String) },
    });
    expect(
      (await request('/api/v1/me', { displayName: 'Changed Name' }, cookie, 'PATCH')).status,
    ).toBe(200);
    const logout = await request('/api/v1/auth/logout', {}, cookie);
    expect(logout.status).toBe(204);
    expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
    expect((await request('/api/v1/me', undefined, cookie, 'GET', secondBase)).status).toBe(401);
  });
  it('enforces CSRF before mutation, preserves field errors and never opens CORS', async () => {
    const payload = { displayName: 'Traveler', email: 'http@example.com', password };
    const rejected = await request('/api/v1/auth/register', payload, undefined, 'POST', base, {
      Origin: 'https://attacker.example',
    });
    expect(rejected.status).toBe(403);
    expect(rejected.headers.get('access-control-allow-origin')).toBeNull();
    const invalid = await request('/api/v1/auth/register', { ...payload, displayName: 'xx' });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { displayName: expect.any(String) },
    });
    expect((await fixture.pool.query('select * from users')).rowCount).toBe(0);
  });
  it('shares accepted route aliases and ignores spoofed forwarded-client headers for quotas', async () => {
    const second = Number(
      (await fixture.pool.query('select extract(second from clock_timestamp()) as second')).rows[0]
        .second,
    );
    if (second > 58) await new Promise((resolve) => setTimeout(resolve, (60 - second) * 1000 + 25));
    for (let i = 0; i < 5; i++) {
      const result = await request(
        i % 2 ? '/api/v1/AUTH/REGISTER/' : '/api/v1/auth/register',
        { displayName: 'xx' },
        undefined,
        'POST',
        i % 2 ? secondBase : base,
        { 'X-Forwarded-For': `203.0.113.${i}` },
      );
      expect(result.status).toBe(400);
    }
    const limited = await request('/api/v1/auth/register', { displayName: 'xx' });
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
  });
  it('uses real cookie identity for Trip CRUD and grants no Trip access merely for being Admin', async () => {
    const { cookie } = await signedIn();
    const created = await request(
      '/api/trips',
      {
        title: 'Account journey',
        destination: 'Hue',
        startDate: '2026-12-01',
        endDate: '2026-12-02',
        timezone: 'UTC',
      },
      cookie,
    );
    expect(created.status).toBe(201);
    const trip = await created.json();
    expect((await request(`/api/trips/${trip.id}`, undefined, cookie, 'GET')).status).toBe(200);
    const admin = (
      await fixture.pool.query(
        "insert into users(email,display_name,password_hash,auth_method,email_verified_at,role) values('admin@example.com','Other Admin','fixture','password',now(),'ADMIN') returning id",
      )
    ).rows[0].id;
    const outsider = await app.get(SessionService).create(admin, false);
    expect(
      (await request(`/api/trips/${trip.id}`, undefined, `vivu.sid=${outsider.token}`, 'GET'))
        .status,
    ).toBe(404);
    expect(
      (
        await request('/api/trips', undefined, undefined, 'GET', base, {
          Authorization: 'Bearer dev-traveler-token',
        })
      ).status,
    ).toBe(401);
  });
  it('returns Google redirects with binding cookies and no provider secrets in JSON or redirect URLs', async () => {
    const start = await request('/api/v1/auth/google/start', {});
    expect(start.status).toBe(200);
    const body = await start.json();
    expect(Object.keys(body)).toEqual(['url']);
    const state = new URL(body.url).searchParams.get('state'),
      binding = start.headers.get('set-cookie')!.split(';')[0];
    const callback = await request(
      `/api/v1/auth/google/callback?state=${state}&code=fixture`,
      undefined,
      binding,
      'GET',
    );
    expect(callback.status).toBe(302);
    expect(callback.headers.get('location')).toBe(`${origin}/`);
    const cookies = callback.headers.getSetCookie();
    expect(cookies.some((cookie) => cookie.startsWith('vivu.sid='))).toBe(true);
    const replay = await request(
      `/api/v1/auth/google/callback?state=${state}&code=fixture`,
      undefined,
      binding,
      'GET',
    );
    expect(replay.status).toBe(302);
    expect(replay.headers.get('location')).toBe(`${origin}/?google_error=invalid_flow`);
  });
  it('denies source/environment/private-file paths instead of falling back to public source', async () => {
    for (const path of [
      '/.env',
      '/.env.rebuild',
      '/.local/account-rebuild/pg-password',
      '/apps/api/src/accounts/passwords.ts',
      '/package.json',
    ]) {
      const response = await fetch(`${base}${path}`);
      expect([403, 404]).toContain(response.status);
    }
  });
  it('rejects malformed/oversized JSON without reflecting submitted password material', async () => {
    const secret = 'PRIVATE_PASSWORD_MATERIAL';
    const malformed = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers,
      body: secret,
    });
    expect(malformed.status).toBe(400);
    const body = await malformed.text();
    expect(body).not.toContain('PRIVATE');
    expect(body).toContain('VALIDATION_ERROR');
    const oversized = await request('/api/v1/auth/register', {
      displayName: 'Traveler',
      email: 'large@example.com',
      password: 'A1!' + 'x'.repeat(20000),
    });
    expect(oversized.status).toBe(413);
    expect((await oversized.text()).length).toBeLessThan(500);
    expect((await fixture.pool.query('select * from users')).rowCount).toBe(0);
  });

  it('charges malformed and oversized JSON against shared quotas before body parsing', async () => {
    const second = Number(
      (await fixture.pool.query('select extract(second from clock_timestamp()) as second')).rows[0]
        .second,
    );
    if (second > 58) await new Promise((resolve) => setTimeout(resolve, (60 - second) * 1000 + 25));
    for (let i = 0; i < 5; i++) {
      const response = await fetch(`${i % 2 ? base : secondBase}/api/v1/AUTH/REGISTER/`, {
        method: 'POST',
        headers,
        body: i % 2 ? 'x'.repeat(20000) : 'not-json',
      });
      expect(response.status).toBe(i % 2 ? 413 : 400);
    }
    expect((await request('/api/v1/auth/register', {})).status).toBe(429);
  });
  it('unrelated and stale Google callbacks cannot erase another active browser flow', async () => {
    const first = await request('/api/v1/auth/google/start', {}),
      second = await request('/api/v1/auth/google/start', {});
    const a = await first.json(),
      b = await second.json();
    const stateA = new URL(a.url).searchParams.get('state'),
      stateB = new URL(b.url).searchParams.get('state');
    const cookieA = first.headers.getSetCookie()[0].split(';')[0],
      cookieB = second.headers.getSetCookie()[0].split(';')[0];
    const invalid = await request(
      '/api/v1/auth/google/callback?state=unrelated&code=x',
      undefined,
      `${cookieA}; ${cookieB}`,
      'GET',
    );
    expect(invalid.headers.get('set-cookie')).toBeNull();
    const old = await request(
      `/api/v1/auth/google/callback?state=${stateA}&error=access_denied`,
      undefined,
      `${cookieA}; ${cookieB}`,
      'GET',
    );
    expect(old.headers.get('set-cookie')).not.toContain(cookieB.split('=')[0]);
    const valid = await request(
      `/api/v1/auth/google/callback?state=${stateB}&code=fixture`,
      undefined,
      cookieB,
      'GET',
    );
    expect(valid.headers.get('location')).toBe(`${origin}/`);
  });
  it('returns sanitized 503 for database unavailability, retains logout cookie and keeps programming failures 500', async () => {
    const { cookie } = await signedIn();
    const sessions = app.get(SessionService),
      original = sessions.logout.bind(sessions);
    try {
      sessions.logout = async () => {
        throw Object.assign(new Error('SECRET_DATABASE_URL'), { code: 'ECONNREFUSED' });
      };
      const unavailable = await request('/api/v1/auth/logout', {}, cookie);
      expect(unavailable.status).toBe(503);
      expect(await unavailable.json()).toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
      expect(unavailable.headers.get('set-cookie')).toBeNull();
      sessions.logout = async () => {
        throw new TypeError('SECRET_PROGRAMMING_ERROR');
      };
      const broken = await request('/api/v1/auth/logout', {}, cookie);
      expect(broken.status).toBe(500);
      expect(await broken.text()).not.toContain('SECRET');
    } finally {
      sessions.logout = original;
    }
    expect((await request('/api/v1/me', undefined, cookie, 'GET')).status).toBe(200);
  });

  it('distinguishes dependency outages from programming errors before quota body parsing', async () => {
    const limiter = app.get(RateLimiter),
      original = limiter.check.bind(limiter);
    try {
      limiter.check = async () => {
        throw Object.assign(new Error('private dependency detail'), { code: '08006' });
      };
      expect((await request('/api/v1/auth/login', {})).status).toBe(503);
      limiter.check = async () => {
        throw new TypeError('private implementation detail');
      };
      const broken = await request('/api/v1/auth/login', {});
      expect(broken.status).toBe(500);
      expect(await broken.text()).not.toContain('private');
    } finally {
      limiter.check = original;
    }
  });

  it('rejects an existing normalized email at signup start without issuing a code or proof', async () => {
    await signedIn();
    const delivered = messages.length;
    const response = await request('/api/v1/auth/registration/start', {
      email: ' HTTP@Example.com ',
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: 'EMAIL_EXISTS',
      fieldErrors: { email: expect.any(String) },
    });
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(messages).toHaveLength(delivered);
    expect((await fixture.pool.query('select * from users')).rowCount).toBe(1);
  });

  it('accepts bodyless logout and Trip deletion without a content type', async () => {
    const { cookie } = await signedIn();
    const created = await request(
      '/api/trips',
      {
        title: 'Delete me',
        destination: 'Hue',
        startDate: '2026-12-01',
        endDate: '2026-12-02',
        timezone: 'UTC',
      },
      cookie,
    );
    const trip = await created.json();
    const deleted = await fetch(`${base}/api/trips/${trip.id}`, {
      method: 'DELETE',
      headers: {
        Origin: origin,
        'X-Vivu-Request': '1',
        Cookie: cookie,
        'X-Confirm-Delete': trip.id,
      },
    });
    expect(deleted.status).toBe(204);
    const logout = await fetch(`${base}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Origin: origin, 'X-Vivu-Request': '1', Cookie: cookie },
    });
    expect(logout.status).toBe(204);
    expect((await request('/api/v1/me', undefined, cookie, 'GET')).status).toBe(401);
  });
  it('accepts live Bearer sessions on profile and Trip reads and mutations without browser headers', async () => {
    const { cookie, user } = await signedIn();
    const authorization = { Authorization: `Bearer ${cookie.slice('vivu.sid='.length)}` };
    const profile = await fetch(`${base}/api/v1/me`, { headers: authorization });
    expect(profile.status).toBe(200);
    expect(await profile.json()).toEqual(user);
    expect((await fetch(`${base}/api/trips`, { headers: authorization })).status).toBe(200);
    const created = await fetch(`${base}/api/trips`, {
      method: 'POST',
      headers: { ...authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Bearer journey',
        destination: 'Hue',
        startDate: '2026-12-01',
        endDate: '2026-12-02',
        timezone: 'UTC',
      }),
    });
    expect(created.status).toBe(201);
    const trip = await created.json();
    expect(
      (
        await fetch(`${base}/api/trips/${trip.id}`, {
          method: 'DELETE',
          headers: { ...authorization, 'X-Confirm-Delete': trip.id },
        })
      ).status,
    ).toBe(204);
  });
  it('rejects conflicting cookie and Bearer credentials with AMBIGUOUS_SESSION', async () => {
    const { cookie, user } = await signedIn();
    const other = await app.get(SessionService).create(user.id, false);
    for (const path of ['/api/v1/me', '/api/trips']) {
      const response = await request(path, undefined, cookie, 'GET', base, {
        Authorization: `Bearer ${other.token}`,
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: 'AMBIGUOUS_SESSION' });
    }
  });
  it('keeps CSRF protection for cookie mutations and rejects non-JSON bodies for Bearer clients', async () => {
    const { cookie } = await signedIn();
    const authorization = { Authorization: `Bearer ${cookie.slice('vivu.sid='.length)}` };
    for (const cookieHeaders of [{ Cookie: cookie }, { Cookie: 'unrelated=value' }]) {
      const response = await fetch(`${base}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { ...authorization, ...cookieHeaders },
      });
      expect(response.status).toBe(403);
    }
    const response = await fetch(`${base}/api/v1/me`, {
      method: 'PATCH',
      headers: { ...authorization, 'Content-Type': 'text/plain' },
      body: '{}',
    });
    expect(response.status).toBe(403);
  });
  it('returns identical login errors for Google, wrong-password and missing accounts without creating sessions', async () => {
    await signedIn();
    await fixture.pool.query('truncate sessions');
    await fixture.pool.query(
      "with account as (insert into users(email,display_name,auth_method,email_verified_at) values('passwordless@example.com','Google Traveler','google',now()) returning id) insert into google_identities(subject,user_id) select 'passwordless-subject',id from account",
    );
    const errors = [];
    for (const email of ['passwordless@example.com', 'http@example.com', 'absent@example.com']) {
      const response = await request('/api/v1/auth/login', {
        email,
        password: 'Wrong Password!2026',
      });
      expect(response.status).toBe(401);
      const { requestId, ...body } = await response.json();
      expect(requestId).toEqual(expect.any(String));
      errors.push(body);
    }
    expect(errors[0]).toEqual(errors[1]);
    expect(errors[1]).toEqual(errors[2]);
    expect(errors[0]).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(0);
  });
});
