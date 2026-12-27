import { beforeAll, afterAll, beforeEach, describe, it, expect } from '@jest/globals';
import { migrate } from '../src/migrations.js';
import { RegistrationService } from '../src/accounts/registration.js';
import { VerificationService } from '../src/accounts/verification.js';
import { Passwords } from '../src/accounts/passwords.js';
import { optimistic, VersionConflict } from '../src/accounts/repository.js';
import { databaseDescribe, ObservedDatabase, isolatedDatabase } from './db-helper.js';
import { AccountError } from '../src/accounts/errors.js';

databaseDescribe('PostgreSQL integration', () => {
  const password = 'Travel Safely!2026';
  type Mail = { email: string; code: string; expiresAt: Date };
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>, db: ObservedDatabase;
  let registration: RegistrationService, verification: VerificationService;
  let messages: Mail[], failMail: boolean, heldSend: (() => Promise<void>) | undefined;
  beforeAll(async () => {
    fixture = await isolatedDatabase();
    db = new ObservedDatabase(fixture.pool);
    await migrate(fixture.pool);
  });
  afterAll(async () => {
    await fixture?.close();
  });
  beforeEach(async () => {
    await fixture.pool.query(
      'truncate users,signup_states,signup_dispatches,signup_proofs cascade',
    );
    messages = [];
    failMail = false;
    heldSend = undefined;
    verification = new VerificationService(
      db,
      {
        async send(message: Mail) {
          messages.push(message);
          expect(db.insideTransaction).toBe(false);
          if (heldSend) await heldSend();
          if (failMail) throw new Error('SMTP credential fixture must never be exposed');
        },
      },
      'test-verification-secret-more-than-32-characters',
      {
        async check() {
          expect(db.insideTransaction).toBe(false);
        },
      },
    );
    registration = new RegistrationService(db, new Passwords(), verification);
  });
  const start = (email = 'traveler@example.com') => verification.start({ email });
  const register = (proof?: string, email = 'traveler@example.com') =>
    registration.register({ displayName: 'Traveler', email, password }, proof);
  async function ready() {
    await start();
    return (await verify()).token as string;
  }
  const verify = (code = messages.at(-1)!.code) =>
    verification.verify({ email: 'traveler@example.com', code });
  async function permitResend() {
    await fixture.pool.query(
      "update signup_dispatches set reserved_at=reserved_at-interval '61 seconds'",
    );
  }

  describe('US001 registration acceptance', () => {
    it('keeps an existing code usable when a resend domain check temporarily fails', async () => {
      await start();
      await permitResend();
      const oldCode = messages[0].code;
      const guarded = new VerificationService(
        db,
        {
          async send(message) {
            messages.push(message);
          },
        },
        'test-secret',
        {
          async check() {
            throw new AccountError(503, 'EMAIL_DOMAIN_UNAVAILABLE', 'Try again');
          },
        },
      );
      await expect(guarded.resend({ email: 'traveler@example.com' })).rejects.toMatchObject({
        status: 503,
      });
      expect(messages).toHaveLength(1);
      expect((await fixture.pool.query('select * from signup_dispatches')).rowCount).toBe(1);
      await expect(verify(oldCode)).resolves.toHaveProperty('token');
    });
    it('rejects a registered email before performing DNS', async () => {
      await fixture.pool.query(
        "insert into users(email,display_name) values('traveler@example.com','Existing Traveler')",
      );
      const guarded = new VerificationService(
        db,
        {
          async send(message) {
            messages.push(message);
          },
        },
        'test-secret',
        {
          async check() {
            throw new AccountError(503, 'EMAIL_DOMAIN_UNAVAILABLE', 'DNS must not run');
          },
        },
      );
      await expect(guarded.start({ email: 'traveler@example.com' })).rejects.toMatchObject({
        status: 409,
        response: { code: 'EMAIL_EXISTS' },
      });
      expect(messages).toHaveLength(0);
    });
    it.each([400, 503])(
      'blocks start/resend before reservation or mail when domain check returns %s',
      async (status) => {
        const guarded = new VerificationService(
          db,
          {
            async send(message) {
              messages.push(message);
            },
          },
          'test-secret',
          {
            async check() {
              expect(db.insideTransaction).toBe(false);
              throw new AccountError(
                status,
                status === 400 ? 'EMAIL_DOMAIN_INVALID' : 'EMAIL_DOMAIN_UNAVAILABLE',
                'Domain check failed',
              );
            },
          },
        );
        for (const action of [
          () => guarded.start({ email: 'person@example.com' }),
          () => guarded.resend({ email: 'person@example.com' }),
        ]) {
          await expect(action()).rejects.toMatchObject({ status });
        }
        expect(messages).toHaveLength(0);
        for (const table of ['users', 'signup_states', 'signup_dispatches', 'signup_proofs'])
          expect((await fixture.pool.query(`select * from ${table}`)).rowCount).toBe(0);
      },
    );
    it('AC01/AC07 verifies email before storing any User/password and consumes browser proof atomically', async () => {
      await start('  TRAVELER@Example.com ');
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(0);
      expect(messages).toHaveLength(1);
      expect(messages[0].code).toMatch(/^[0-9]{6}$/);
      const challenge = (await fixture.pool.query('select * from signup_states')).rows[0];
      expect(challenge.delivery_status).toBe('sent');
      expect(challenge.code_hash).toMatch(/^[a-f0-9]{64}$/);
      const proof = await verify();
      expect(proof.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(0);
      const stored = (await fixture.pool.query('select * from signup_proofs')).rows[0];
      expect(stored.token_hash).not.toBe(proof.token);
      expect(stored.expires_at.getTime() - stored.created_at.getTime()).toBe(600000);
      const user = await register(proof.token);
      expect(user).toMatchObject({
        email: 'traveler@example.com',
        displayName: 'Traveler',
        role: 'TRAVELER',
      });
      const row = (await fixture.pool.query('select * from users')).rows[0];
      expect(row.password_hash).toMatch(/^scrypt\$/);
      expect(row.email_verified_at).not.toBeNull();
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(0);
      await expect(register(proof.token)).rejects.toMatchObject({ status: 400 });
    });
    it('AC02/AC06 accepts one completion per proof and never replaces an existing password', async () => {
      const proof = await ready();
      const results = await Promise.allSettled([register(proof), register(proof)]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(1);
      const hash = (await fixture.pool.query('select password_hash from users')).rows[0]
        .password_hash;
      await permitResend();
      await expect(start()).rejects.toMatchObject({ status: 409 });
      expect(messages).toHaveLength(1);
      expect(
        (await fixture.pool.query('select password_hash from users')).rows[0].password_hash,
      ).toBe(hash);
    });
    it.each(['password', 'google', 'legacy'])(
      'AC02 rejects a normalized existing %s email before code reservation or dispatch',
      async (kind) => {
        await db.transaction(async (client) => {
          const user = (
            await client.query(
              "insert into users(email,display_name,auth_method,password_hash,email_verified_at) values('traveler@example.com','Existing Traveler',$1,$2,$3) returning id",
              [
                kind,
                kind === 'password' ? 'unchanged-fixture-hash' : null,
                kind === 'legacy' ? null : new Date(),
              ],
            )
          ).rows[0];
          if (kind === 'google')
            await client.query(
              "insert into google_identities(subject,user_id) values('existing-subject',$1)",
              [user.id],
            );
        });
        const original = (await fixture.pool.query('select * from users')).rows[0];
        for (const action of [
          () => start('  TRAVELER@Example.com '),
          () => verification.resend({ email: 'TRAVELER@example.com' }),
          () => verification.verify({ email: 'traveler@example.com', code: '123456' }),
        ]) {
          await expect(action()).rejects.toMatchObject({
            status: 409,
            response: { code: 'EMAIL_EXISTS', fieldErrors: { email: expect.any(String) } },
          });
        }
        expect(messages).toHaveLength(0);
        for (const table of ['signup_states', 'signup_dispatches', 'signup_proofs', 'sessions'])
          expect((await fixture.pool.query(`select * from ${table}`)).rowCount).toBe(0);
        expect((await fixture.pool.query('select * from users')).rows[0]).toEqual(original);
      },
    );
    it('AC06 arbitrates independent valid proofs for one normalized email with exactly one conflict', async () => {
      const first = await ready();
      await permitResend();
      await start();
      const second = (await verify()).token;
      const results = await Promise.allSettled([
        register(first),
        register(second, ' TRAVELER@Example.com '),
      ]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(results.find((result) => result.status === 'rejected')).toMatchObject({
        reason: { status: 409 },
      });
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(1);
      expect(
        (await fixture.pool.query('select * from signup_proofs where consumed_at is null'))
          .rowCount,
      ).toBe(1);
    });
    it('requires an unexpired email-bound proof and rolls its consumption back on a uniqueness conflict', async () => {
      await expect(register()).rejects.toMatchObject({ status: 400 });
      const proof = await ready();
      await expect(register(proof, 'another@example.com')).rejects.toMatchObject({ status: 400 });
      await fixture.pool.query("update signup_proofs set expires_at=now()-interval '1 second'");
      await expect(register(proof)).rejects.toMatchObject({ status: 400 });
      await fixture.pool.query("update signup_proofs set expires_at=now()+interval '10 minutes'");
      await fixture.pool.query(
        "insert into users(email,display_name) values('traveler@example.com','Legacy User')",
      );
      await expect(register(proof)).rejects.toMatchObject({ status: 409 });
      expect(
        (await fixture.pool.query('select consumed_at from signup_proofs')).rows[0].consumed_at,
      ).toBeNull();
    });
    it('AC03/AC04/AC05 rejects roles and invalid fields before account/session creation', async () => {
      for (const role of ['ADMIN', 'PROVIDER', 'OWNER', 'EDITOR', 'VIEWER'])
        await expect(
          registration.register({
            displayName: 'Traveler',
            email: 'a@example.com',
            password,
            role,
          }),
        ).rejects.toMatchObject({ status: 403 });
      for (const fields of [{ displayName: 'ab' }, { email: 'bad' }, { password: 'too-short' }])
        await expect(
          registration.register({
            displayName: 'Traveler',
            email: 'a@example.com',
            password,
            ...fields,
          }),
        ).rejects.toMatchObject({ status: 400 });
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(0);
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(0);
    });
  });
  describe('US001 mailbox proof and optimistic races', () => {
    it('AC08 persists five wrong attempts, then rejects even a correct code', async () => {
      await start();
      const correct = messages[0].code,
        wrong = correct === '000000' ? '000001' : '000000';
      for (let i = 0; i < 5; i++)
        await expect(verify(wrong)).rejects.toMatchObject({ status: 400 });
      expect(
        (await fixture.pool.query('select attempts from signup_states')).rows[0].attempts,
      ).toBe(5);
      await expect(verify(correct)).rejects.toMatchObject({ status: 400 });
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(0);
    });
    it('AC08 rejects expired proofs and consumes concurrent correct proofs once', async () => {
      await start();
      await fixture.pool.query("update signup_states set expires_at=now()-interval '1 second'");
      await expect(verify()).rejects.toMatchObject({ status: 400 });
      await fixture.pool.query("update signup_states set expires_at=now()+interval '10 minutes'");
      const results = await Promise.allSettled([verify(), verify()]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      await expect(verify()).rejects.toMatchObject({ status: 400 });
      expect((await fixture.pool.query('select * from users')).rowCount).toBe(0);
    });
    it('AC09 serializes by version so concurrent resends cannot bypass cooldown', async () => {
      await start();
      const old = messages[0].code;
      await expect(verification.resend({ email: 'traveler@example.com' })).rejects.toMatchObject({
        status: 429,
      });
      await permitResend();
      const results = await Promise.allSettled([
        verification.resend({ email: 'traveler@example.com' }),
        verification.resend({ email: 'traveler@example.com' }),
      ]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(messages).toHaveLength(2);
      if (messages[1].code !== old)
        await expect(verify(old)).rejects.toMatchObject({ status: 400 });
    });
    it('AC09 enforces a trailing-hour quota rather than resetting a fixed hourly bucket', async () => {
      await start();
      for (let i = 0; i < 4; i++) {
        await permitResend();
        await verification.resend({ email: 'traveler@example.com' });
      }
      await permitResend();
      await expect(verification.resend({ email: 'traveler@example.com' })).rejects.toMatchObject({
        status: 429,
      });
      expect(messages).toHaveLength(5);
      await fixture.pool.query(
        "update signup_dispatches set reserved_at=now()-interval '61 minutes' where challenge_id=(select challenge_id from signup_dispatches order by reserved_at limit 1)",
      );
      await verification.resend({ email: 'traveler@example.com' });
      expect(messages).toHaveLength(6);
    });
    it('AC10 keeps failed or unfinished delivery unusable and lets an allowed resend recover', async () => {
      failMail = true;
      await expect(start()).rejects.toMatchObject({ status: 503 });
      await expect(verify()).rejects.toMatchObject({ status: 400 });
      expect(
        (await fixture.pool.query('select delivery_status from signup_states')).rows[0]
          .delivery_status,
      ).toBe('failed');
      failMail = false;
      await permitResend();
      await verification.resend({ email: 'traveler@example.com' });
      await expect(verify()).resolves.toMatchObject({ token: expect.any(String) });
    });
    it('AC10 prevents late delivery completion from modifying a replacement challenge', async () => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let entered!: () => void;
      const sending = new Promise<void>((resolve) => {
        entered = resolve;
      });
      heldSend = () => {
        entered();
        return gate;
      };
      const pending = start();
      await sending;
      const old = messages[0].code;
      await expect(verify(old)).rejects.toMatchObject({ status: 400 });
      heldSend = undefined;
      await permitResend();
      await verification.resend({ email: 'traveler@example.com' });
      release();
      await expect(pending).rejects.toMatchObject({ status: 409 });
      expect(
        (await fixture.pool.query('select delivery_status from signup_states')).rows[0]
          .delivery_status,
      ).toBe('sent');
      await expect(verify()).resolves.toMatchObject({ token: expect.any(String) });
    });
    it('AC10 prevents a late delivery failure from invalidating a successfully delivered replacement', async () => {
      let release!: () => void, entered!: () => void;
      const gate = new Promise<void>((resolve) => {
          release = resolve;
        }),
        sending = new Promise<void>((resolve) => {
          entered = resolve;
        });
      heldSend = () => {
        entered();
        return gate;
      };
      const pending = start();
      await sending;
      heldSend = undefined;
      await permitResend();
      await verification.resend({ email: 'traveler@example.com' });
      failMail = true;
      release();
      await expect(pending).rejects.toMatchObject({ status: 503 });
      expect(
        (await fixture.pool.query('select delivery_status from signup_states')).rows[0]
          .delivery_status,
      ).toBe('sent');
      await expect(verify()).resolves.toMatchObject({ token: expect.any(String) });
    });
    it('bounds optimistic conflict retries at three and rolls back every failed attempt', async () => {
      await start();
      let attempts = 0;
      await expect(
        optimistic(db, async (client) => {
          attempts++;
          const state = (
            await client.query('select version from signup_states where email=$1', [
              'traveler@example.com',
            ])
          ).rows[0];
          await fixture.pool.query('update signup_states set version=version+1 where email=$1', [
            'traveler@example.com',
          ]);
          await client.query(
            'insert into signup_dispatches(challenge_id,email) values(gen_random_uuid(),$1)',
            ['traveler@example.com'],
          );
          const result = await client.query(
            'update signup_states set version=version+1 where email=$1 and version=$2',
            ['traveler@example.com', state.version],
          );
          if (!result.rowCount) throw new VersionConflict();
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(attempts).toBe(3);
      expect(messages).toHaveLength(1);
      expect((await fixture.pool.query('select * from signup_dispatches')).rowCount).toBe(1);
    });
  });
});
