import { beforeAll, beforeEach, afterAll, describe, it, expect, jest } from '@jest/globals';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { Passwords } from '../src/accounts/passwords.js';
import { SessionService } from '../src/accounts/sessions.js';
import { GoogleSignIn, GoogleOidcProvider } from '../src/accounts/google.js';
import { databaseDescribe, ObservedDatabase, isolatedDatabase } from './db-helper.js';
import type { PoolClient } from 'pg';

databaseDescribe('PostgreSQL integration', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>,
    db: ObservedDatabase,
    sessions: SessionService,
    google: GoogleSignIn;
  let identity: { subject: string; email: string; displayName: string };
  const challenges = new Map<string, string>();
  const provider = {
    enabled: true,
    authorizationUrl: ({
      state,
      nonce,
      challenge,
    }: {
      state: string;
      nonce: string;
      challenge: string;
    }) => {
      challenges.set(nonce, challenge);
      return `https://accounts.google.com/auth?state=${state}&nonce=${nonce}&code_challenge=${challenge}`;
    },
    async exchange(_code: string, _verifier: string, _nonce: string) {
      expect(db.insideTransaction).toBe(false);
      const stored = (
        await fixture.pool.query('select * from google_auth_flows where nonce=$1', [_nonce])
      ).rows[0];
      expect(stored.consumed_at).not.toBeNull();
      expect(stored.verifier_encrypted).not.toContain(_verifier);
      expect(_verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(challenges.get(_nonce)).toBe(
        createHash('sha256').update(_verifier).digest('base64url'),
      );
      return { ...identity };
    },
  };
  beforeAll(async () => {
    fixture = await isolatedDatabase();
    db = new ObservedDatabase(fixture.pool);
    await migrate(fixture.pool);
    sessions = new SessionService(db, new Passwords());
  });
  beforeEach(async () => {
    await fixture.pool.query('truncate users,google_auth_flows cascade');
    identity = {
      subject: 'google-subject-1',
      email: 'google@example.com',
      displayName: 'Google Traveler',
    };
    google = new GoogleSignIn(db, sessions, provider, 'google-flow-secret-more-than-32-characters');
  });
  afterAll(async () => {
    await fixture?.close();
  });
  async function flow() {
    const started = await google.start({});
    return { ...started, state: new URL(started.url).searchParams.get('state')! };
  }
  describe('US002-AC09/AC10 Google identity transactions', () => {
    it('creates a verified passwordless Traveler and reuses stable subject after provider email changes', async () => {
      const first = await flow(),
        result = await google.complete({ state: first.state, code: 'fixture-code' }, first.binding);
      expect(result.user.role).toBe('TRAVELER');
      expect((await sessions.current(result.token)).id).toBe(result.user.id);
      const row = (await fixture.pool.query('select * from users')).rows[0];
      expect(row.password_hash).toBeNull();
      expect(row.email_verified_at).not.toBeNull();
      expect(row.auth_method).toBe('google');
      identity.email = 'changed@example.com';
      const second = await flow();
      const returning = await google.complete(
        { state: second.state, code: 'fixture-code' },
        second.binding,
      );
      expect(returning.user.id).toBe(result.user.id);
      expect(returning.user.email).toBe('google@example.com');
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(1);
    });
    it('rejects wrong browser binding without consuming a legitimate flow, then rejects replay', async () => {
      const started = await flow();
      await expect(
        google.complete({ state: started.state, code: 'fixture' }, 'wrong-browser'),
      ).rejects.toMatchObject({ status: 400 });
      await google.complete({ state: started.state, code: 'fixture' }, started.binding);
      await expect(
        google.complete({ state: started.state, code: 'fixture' }, started.binding),
      ).rejects.toMatchObject({ status: 400 });
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(1);
    });
    it('rejects expiry, cancellation and concurrent reuse without extra sessions', async () => {
      const expired = await flow();
      await fixture.pool.query("update google_auth_flows set expires_at=now()-interval '1 second'");
      await expect(
        google.complete({ state: expired.state, code: 'fixture' }, expired.binding),
      ).rejects.toMatchObject({ status: 400 });
      const cancelled = await flow();
      await expect(
        google.complete({ state: cancelled.state, error: 'access_denied' }, cancelled.binding),
      ).rejects.toMatchObject({ status: 400 });
      const active = await flow();
      const results = await Promise.allSettled([
        google.complete({ state: active.state, code: 'fixture' }, active.binding),
        google.complete({ state: active.state, code: 'fixture' }, active.binding),
      ]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(1);
    });
    it('does not link or verify a password account with a matching email', async () => {
      const user = (
        await fixture.pool.query(
          "insert into users(email,display_name,password_hash,auth_method) values('google@example.com','Password User','unchanged-hash','password') returning id",
        )
      ).rows[0].id;
      const started = await flow();
      await expect(
        google.complete({ state: started.state, code: 'fixture' }, started.binding),
      ).rejects.toMatchObject({ status: 409 });
      const row = (await fixture.pool.query('select * from users where id=$1', [user])).rows[0];
      expect(row.email_verified_at).toBeNull();
      expect(row.password_hash).toBe('unchanged-hash');
      expect((await fixture.pool.query('select * from google_identities')).rowCount).toBe(0);
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(0);
    });
    it('arbitrates simultaneous creation for the same provider subject', async () => {
      const a = await flow(),
        b = await flow();
      const results = await Promise.all([
        google.complete({ state: a.state, code: 'fixture' }, a.binding),
        google.complete({ state: b.state, code: 'fixture' }, b.binding),
      ]);
      expect(results[0].user.id).toBe(results[1].user.id);
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(1);
      expect((await fixture.pool.query('select * from google_identities')).rowCount).toBe(1);
    });
    it('re-resolves the subject when a competing identity commits between the subject and email reads', async () => {
      const started = await flow();
      let winnerId = '',
        interleaved = false;
      const gated = {
        pool: fixture.pool,
        transaction: <T>(work: (client: PoolClient) => Promise<T>) =>
          db.transaction(async (client) => {
            const proxy = {
              query: async (sql: string, values?: unknown[]) => {
                const result = await client.query(sql, values);
                if (
                  !interleaved &&
                  sql.includes('join google_identities') &&
                  result.rowCount === 0
                ) {
                  interleaved = true;
                  winnerId = await db.transaction(async (other) => {
                    const row = (
                      await other.query(
                        "insert into users(email,display_name,auth_method,email_verified_at) values($1,$2,'google',now()) returning id",
                        [identity.email, identity.displayName],
                      )
                    ).rows[0];
                    await other.query(
                      'insert into google_identities(subject,user_id) values($1,$2)',
                      [identity.subject, row.id],
                    );
                    return row.id;
                  });
                }
                return result;
              },
            } as unknown as PoolClient;
            return work(proxy);
          }),
      } as Database;
      const contender = new GoogleSignIn(
        gated,
        sessions,
        provider,
        'google-flow-secret-more-than-32-characters',
      );
      const result = await contender.complete(
        { state: started.state, code: 'fixture' },
        started.binding,
      );
      expect(result.user.id).toBe(winnerId);
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(1);
    });
    it('disables unconfigured providers and enforces the cross-table identity constraint', async () => {
      const disabled = new GoogleSignIn(db, sessions, { ...provider, enabled: false }, 'fixture');
      await expect(disabled.start({})).rejects.toMatchObject({ status: 503 });
      await expect(
        fixture.pool.query(
          "insert into users(email,display_name,auth_method,email_verified_at) values('orphan@example.com','Orphan User','google',now())",
        ),
      ).rejects.toMatchObject({ code: '23514' });
    });
  });
});

describe('real Google token verification with local signed fixtures', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  function token(overrides: Record<string, unknown> = {}, badSignature = false) {
    const now = Math.floor(Date.now() / 1000);
    const head = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'fixture' })).toString(
      'base64url',
    );
    const body = Buffer.from(
      JSON.stringify({
        iss: 'https://accounts.google.com',
        aud: 'fixture-client',
        sub: 'fixture-subject',
        iat: now - 1,
        exp: now + 3600,
        email: 'verified@example.com',
        email_verified: true,
        name: 'Verified User',
        nonce: 'fixture-nonce',
        ...overrides,
      }),
    ).toString('base64url');
    const signature = sign('RSA-SHA256', Buffer.from(`${head}.${body}`), privateKey);
    if (badSignature) signature[0] ^= 1;
    return `${head}.${body}.${signature.toString('base64url')}`;
  }
  it('accepts valid signatures/claims and rejects each invalid claim or signature through the official verifier', async () => {
    const client = new OAuth2Client('fixture-client');
    let current = token();
    const getToken = jest
      .spyOn(client, 'getToken')
      .mockImplementation((async () => ({ tokens: { id_token: current } })) as never);
    const getCerts = jest
      .spyOn(client, 'getFederatedSignonCertsAsync')
      .mockImplementation((async () => ({
        certs: { fixture: publicKey.export({ type: 'spki', format: 'pem' }).toString() },
        format: 'PEM',
      })) as never);
    try {
      const adapter = new GoogleOidcProvider(
        {
          clientId: 'fixture-client',
          clientSecret: 'fixture-secret',
          redirectUri: 'http://127.0.0.1/callback',
        },
        client,
      );
      await expect(
        adapter.exchange('fixture-code', 'fixture-verifier', 'fixture-nonce'),
      ).resolves.toMatchObject({ subject: 'fixture-subject', email: 'verified@example.com' });
      for (const overrides of [
        { iss: 'https://attacker.example' },
        { aud: 'wrong-client' },
        { exp: Math.floor(Date.now() / 1000) - 3600 },
        { nonce: 'wrong-nonce' },
        { email_verified: false },
        { sub: '' },
      ]) {
        current = token(overrides);
        await expect(adapter.exchange('code', 'verifier', 'fixture-nonce')).rejects.toMatchObject({
          status: 401,
        });
      }
      current = token({}, true);
      await expect(adapter.exchange('code', 'verifier', 'fixture-nonce')).rejects.toMatchObject({
        status: 401,
      });
    } finally {
      getToken.mockRestore();
      getCerts.mockRestore();
    }
  });
});
