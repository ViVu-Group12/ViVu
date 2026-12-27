import { beforeAll, afterAll, beforeEach, describe, it, expect } from '@jest/globals';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { SessionService } from '../src/accounts/sessions.js';
import { Passwords } from '../src/accounts/passwords.js';
import { digest } from '../src/accounts/repository.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('PostgreSQL integration', () => {
  const password = 'Travel Safely!2026';
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>,
    db: Database,
    sessions: SessionService,
    otherInstance: SessionService,
    userId: string,
    hash: string;
  beforeAll(async () => {
    fixture = await isolatedDatabase();
    db = new Database(fixture.pool);
    await migrate(fixture.pool);
    hash = await new Passwords().hash(password);
  });
  afterAll(async () => {
    await fixture?.close();
  });
  beforeEach(async () => {
    await fixture.pool.query('truncate users cascade');
    userId = (
      await fixture.pool.query(
        "insert into users(email,display_name,password_hash,auth_method,email_verified_at) values('traveler@example.com','Traveler',$1,'password',now()) returning id",
        [hash],
      )
    ).rows[0].id;
    sessions = new SessionService(db, new Passwords());
    otherInstance = new SessionService(new Database(fixture.pool), new Passwords());
  });
  const login = (rememberMe = false, previous?: string) =>
    sessions.login({ email: 'traveler@example.com', password, rememberMe }, previous);
  describe('US002 password and profile acceptance', () => {
    it('AC01 returns profile and a hashed opaque session with the approved lifetime', async () => {
      const result = await login();
      expect(result.user.id).toBe(userId);
      expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const stored = (await fixture.pool.query('select * from sessions')).rows[0];
      expect(stored.token_hash).toBe(digest(result.token));
      expect(stored.token_hash).not.toBe(result.token);
      expect(stored.expires_at.getTime() - stored.created_at.getTime()).toBe(86400000);
      expect(await otherInstance.current(result.token)).toEqual(result.user);
      const remembered = await login(true);
      const persistent = (
        await fixture.pool.query('select * from sessions where token_hash=$1', [
          digest(remembered.token),
        ])
      ).rows[0];
      expect(persistent.expires_at.getTime() - persistent.created_at.getTime()).toBe(2592000000);
    });
    it('AC02/AC07 uses identical public errors for wrong-password and nonexistent accounts', async () => {
      await fixture.pool.query(
        "with account as (insert into users(email,display_name,auth_method,email_verified_at) values('google@example.com','Google Traveler','google',now()) returning id) insert into google_identities(subject,user_id) select 'passwordless-session-subject',id from account",
      );
      const responses = [];
      for (const email of ['traveler@example.com', 'absent@example.com', 'google@example.com']) {
        try {
          await sessions.login({ email, password: 'Wrong Password!2026' });
          throw new Error('Expected rejection');
        } catch (error) {
          expect(error).toMatchObject({ status: 401 });
          responses.push((error as { getResponse(): unknown }).getResponse());
        }
      }
      expect(responses[0]).toEqual(responses[1]);
      expect(responses[1]).toEqual(responses[2]);
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(0);
    });
    it('AC08 rejects correct unverified credentials without creating a session', async () => {
      await fixture.pool.query('update users set email_verified_at=null where id=$1', [userId]);
      await expect(login()).rejects.toMatchObject({ status: 403 });
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(0);
    });
    it('AC04/AC05/AC06 rejects missing sessions and escalation, persists only the trimmed name', async () => {
      await expect(sessions.current()).rejects.toMatchObject({ status: 401 });
      await expect(sessions.update('invalid', { displayName: 'Valid Name' })).rejects.toMatchObject(
        {
          status: 401,
        },
      );
      const { token } = await login();
      for (const role of ['ADMIN', 'OWNER', 'EDITOR', 'VIEWER'])
        await expect(
          sessions.update(token, { displayName: 'Valid Name', role }),
        ).rejects.toMatchObject({ status: 403 });
      for (const data of [
        { email: 'other@example.com' },
        { password: 'Other Password!123' },
        { displayName: 'xx' },
      ])
        await expect(sessions.update(token, data)).rejects.toMatchObject({ status: 400 });
      expect((await sessions.update(token, { displayName: '  Updated Name  ' })).displayName).toBe(
        'Updated Name',
      );
      expect((await otherInstance.current(token)).displayName).toBe('Updated Name');
      const row = (await fixture.pool.query('select * from users where id=$1', [userId])).rows[0];
      expect(row.password_hash).toBe(hash);
      expect(row.email).toBe('traveler@example.com');
      expect(row.role).toBe('TRAVELER');
    });
  });
  describe('US002 session lifecycle and cross-instance revocation', () => {
    it('AC03 rotates only the presented session and logs out only the current device', async () => {
      const a = await login(),
        b = await login(),
        replacement = await login(false, a.token);
      await expect(otherInstance.current(a.token)).rejects.toMatchObject({ status: 401 });
      expect((await otherInstance.current(b.token)).id).toBe(userId);
      await sessions.logout(replacement.token);
      await expect(otherInstance.current(replacement.token)).rejects.toMatchObject({ status: 401 });
      expect((await otherInstance.current(b.token)).id).toBe(userId);
      await expect(sessions.logout()).resolves.toBeUndefined();
    });
    it('denies expired sessions and the former public development token', async () => {
      const { token } = await login();
      await fixture.pool.query("update sessions set expires_at=now()-interval '1 second'");
      await expect(otherInstance.current(token)).rejects.toMatchObject({ status: 401 });
      await expect(otherInstance.current('dev-traveler-token')).rejects.toMatchObject({
        status: 401,
      });
    });
    it('rolls back both replacement creation and prior revocation on commit failure', async () => {
      const old = await login();
      await fixture.pool.query(
        "create function fail_session_commit() returns trigger language plpgsql as $$ begin raise exception 'injected failure'; end $$; create constraint trigger fail_session after insert on sessions deferrable initially deferred for each row execute function fail_session_commit()",
      );
      try {
        await expect(login(false, old.token)).rejects.toThrow();
      } finally {
        await fixture.pool.query(
          'drop trigger fail_session on sessions; drop function fail_session_commit()',
        );
      }
      expect((await otherInstance.current(old.token)).id).toBe(userId);
      expect((await fixture.pool.query('select * from sessions')).rowCount).toBe(1);
    });
  });
});
