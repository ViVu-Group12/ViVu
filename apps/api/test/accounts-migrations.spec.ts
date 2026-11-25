import { describe, it, expect } from '@jest/globals';
import { readFile, mkdtemp, writeFile, rm, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ROOT } from '../src/config.js';
import { migrate } from '../src/migrations.js';
import { isolatedDatabase } from './db-helper.js';

const expectedMigrationCount = JSON.parse(
  readFileSync(resolve(ROOT, 'apps/api/drizzle/meta/_journal.json'), 'utf8'),
).entries.length;

async function journal(folder: string, tags: string[]) {
  await mkdir(resolve(folder, 'meta'), { recursive: true });
  await writeFile(
    resolve(folder, 'meta/_journal.json'),
    JSON.stringify({
      version: '7',
      dialect: 'postgresql',
      entries: tags.map((tag, index) => ({
        idx: index,
        version: '7',
        when: index + 1,
        tag,
        breakpoints: true,
      })),
    }),
  );
}
async function removeMigrationFixture(folder: string) {
  if (!folder.startsWith(resolve(tmpdir(), 'vivu-migration-')))
    throw new Error('Unsafe temporary migration path');
  await rm(folder, { recursive: true });
}
describe('US001 additive migration and data safety', () => {
  it('converts the earlier copied-SQL Drizzle hashes without replaying or changing an account', async () => {
    const db = await isolatedDatabase();
    try {
      await migrate(db.pool);
      const user = (
        await db.pool.query(
          "insert into users(email,display_name,password_hash,auth_method,email_verified_at) values('generated@example.com','Generated Traveler','keep-hash','password',now()) returning *",
        )
      ).rows[0];
      const session = (
        await db.pool.query(
          "insert into sessions(user_id,token_hash,expires_at) values($1,'keep-session',now()+interval '1 day') returning *",
          [user.id],
        )
      ).rows[0];
      const entries = JSON.parse(
        await readFile(resolve(ROOT, 'apps/api/drizzle/meta/_journal.json'), 'utf8'),
      ).entries;
      for (const [index, name] of [
        [1, '002_accounts.sql'],
        [2, '003_email_first_signup.sql'],
      ] as const) {
        const oldSql = (await readFile(resolve(ROOT, 'apps/api/migrations', name), 'utf8')).replace(
          /\r\n/g,
          '\n',
        );
        await db.pool.query('update drizzle.__drizzle_migrations set hash=$1 where created_at=$2', [
          createHash('sha256').update(oldSql).digest('hex'),
          entries[index].when,
        ]);
      }
      await migrate(db.pool);
      await migrate(db.pool);
      expect((await db.pool.query('select * from users where id=$1', [user.id])).rows[0]).toEqual(
        user,
      );
      expect(
        (await db.pool.query('select * from sessions where id=$1', [session.id])).rows[0],
      ).toEqual(session);
      expect(
        (await db.pool.query('select count(*)::int as count from drizzle.__drizzle_migrations'))
          .rows[0].count,
      ).toBe(expectedMigrationCount);
    } finally {
      await db.close();
    }
  });
  it('upgrades an existing main Drizzle core without replaying its initial migration', async () => {
    const db = await isolatedDatabase();
    try {
      const sql = await readFile(
        resolve(ROOT, 'apps/api/drizzle/0000_broken_ironclad.sql'),
        'utf8',
      );
      await db.pool.query(sql.replaceAll('--> statement-breakpoint', ''));
      const entry = JSON.parse(
        await readFile(resolve(ROOT, 'apps/api/drizzle/meta/_journal.json'), 'utf8'),
      ).entries[0];
      await db.pool.query(
        'create schema drizzle; create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint)',
      );
      await db.pool.query(
        'insert into drizzle.__drizzle_migrations(hash,created_at) values($1,$2)',
        [createHash('sha256').update(sql).digest('hex'), entry.when],
      );
      const user = (
        await db.pool.query("insert into users(email) values('native@example.com') returning id")
      ).rows[0].id;
      await migrate(db.pool);
      await migrate(db.pool);
      expect((await db.pool.query('select id,auth_method from users')).rows).toEqual([
        { id: user, auth_method: 'legacy' },
      ]);
      expect(
        (await db.pool.query('select count(*)::int as count from drizzle.__drizzle_migrations'))
          .rows[0].count,
      ).toBe(expectedMigrationCount);
    } finally {
      await db.close();
    }
  });
  it('rejects a changed applied Drizzle migration before touching account data', async () => {
    const db = await isolatedDatabase();
    try {
      await migrate(db.pool);
      await db.pool.query(
        "insert into users(email,display_name) values('retained@example.com','Retained Traveler')",
      );
      await db.pool.query(
        "update drizzle.__drizzle_migrations set hash='changed' where id=(select max(id) from drizzle.__drizzle_migrations)",
      );
      await expect(migrate(db.pool)).rejects.toThrow('Applied migration was changed');
      expect((await db.pool.query('select email from users')).rows).toEqual([
        { email: 'retained@example.com' },
      ]);
    } finally {
      await db.close();
    }
  });
  it('serializes simultaneous Drizzle initialization with one journal entry per migration', async () => {
    const db = await isolatedDatabase();
    try {
      await Promise.all([migrate(db.pool), migrate(db.pool)]);
      expect(
        (await db.pool.query('select count(*)::int as count from drizzle.__drizzle_migrations'))
          .rows[0].count,
      ).toBe(expectedMigrationCount);
    } finally {
      await db.close();
    }
  });
  it('adopts existing account history into Drizzle without revoking a live session or changing a user', async () => {
    const db = await isolatedDatabase();
    try {
      await db.pool.query(
        'create table schema_migrations(name text primary key,checksum text not null,applied_at timestamptz not null default now())',
      );
      for (const name of ['001_trip_crud.sql', '002_accounts.sql', '003_email_first_signup.sql']) {
        const sql = (await readFile(resolve(ROOT, 'apps/api/migrations', name), 'utf8')).replace(
          /\r\n/g,
          '\n',
        );
        await db.pool.query(sql);
        await db.pool.query('insert into schema_migrations(name,checksum) values($1,$2)', [
          name,
          createHash('sha256').update(sql).digest('hex'),
        ]);
      }
      const user = (
        await db.pool.query(
          "insert into users(email,display_name,password_hash,auth_method,email_verified_at) values('kept@example.com','Kept Traveler','unchanged-hash','password',now()) returning *",
        )
      ).rows[0];
      const session = (
        await db.pool.query(
          "insert into sessions(user_id,token_hash,expires_at) values($1,'unchanged-session',now()+interval '1 day') returning *",
          [user.id],
        )
      ).rows[0];
      await migrate(db.pool);
      await migrate(db.pool);
      expect((await db.pool.query('select * from users where id=$1', [user.id])).rows[0]).toEqual(
        user,
      );
      expect(
        (await db.pool.query('select * from sessions where id=$1', [session.id])).rows[0],
      ).toEqual(session);
      expect(
        (await db.pool.query('select count(*)::int as count from drizzle.__drizzle_migrations'))
          .rows[0].count,
      ).toBe(expectedMigrationCount);
      expect(
        (await db.pool.query('select count(*)::int as count from schema_migrations')).rows[0].count,
      ).toBe(3);
    } finally {
      await db.close();
    }
  });
  it('refuses an implicit upgrade of an existing application database', () => {
    const result = spawnSync(process.execPath, [resolve(ROOT, 'apps/api/scripts/migrate.cjs')], {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 5000,
      env: {
        ...process.env,
        DATABASE_URL: 'postgresql://fixture:fixture@127.0.0.1:1/existing_application',
        ALLOW_AUTH_SCHEMA_UPGRADE: '',
      },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Refusing implicit account upgrade');
  });
  it('replays all migrations without recreating tables or changing the ledger', async () => {
    const db = await isolatedDatabase();
    try {
      await migrate(db.pool);
      await migrate(db.pool);
      expect(
        (await db.pool.query('select count(*)::int as count from drizzle.__drizzle_migrations'))
          .rows[0].count,
      ).toBe(expectedMigrationCount);
      await expect(
        db.pool.query("insert into users(email,display_name) values('invalid@example.com','xx')"),
      ).rejects.toMatchObject({ code: '23514' });
    } finally {
      await db.close();
    }
  });
  it('preserves existing user/Trip ownership while revoking pre-authentication sessions', async () => {
    const db = await isolatedDatabase();
    try {
      await db.pool.query(
        await readFile(resolve(ROOT, 'apps/api/migrations/001_trip_crud.sql'), 'utf8'),
      );
      const user = (
        await db.pool.query("insert into users(email) values('LEGACY@Example.com') returning id")
      ).rows[0].id;
      const trip = (
        await db.pool.query(
          "insert into trips(owner_id,title,destination,start_date,end_date,timezone) values($1,'Preserve','Hue','2026-12-01','2026-12-02','UTC') returning id",
          [user],
        )
      ).rows[0].id;
      await db.pool.query(
        "insert into sessions(user_id,token_hash,expires_at) values($1,'legacy-token',now()+interval '1 day')",
        [user],
      );
      await migrate(db.pool);
      const account = (await db.pool.query('select * from users where id=$1', [user])).rows[0];
      expect(account.email).toBe('legacy@example.com');
      expect(account.email_verified_at).toBeNull();
      expect(account.auth_method).toBe('legacy');
      expect(
        (await db.pool.query('select owner_id from trips where id=$1', [trip])).rows[0].owner_id,
      ).toBe(user);
      expect(
        (await db.pool.query('select revoked_at from sessions where user_id=$1', [user])).rows[0]
          .revoked_at,
      ).not.toBeNull();
    } finally {
      await db.close();
    }
  });
  it('rolls back an upgrade that encounters previously distinct case-variant emails', async () => {
    const db = await isolatedDatabase();
    try {
      await db.pool.query(
        await readFile(resolve(ROOT, 'apps/api/migrations/001_trip_crud.sql'), 'utf8'),
      );
      await db.pool.query(
        "insert into users(email) values('SAME@example.com'),('same@example.com')",
      );
      await expect(migrate(db.pool)).rejects.toThrow(/collision/i);
      expect((await db.pool.query('select count(*)::int as count from users')).rows[0].count).toBe(
        2,
      );
      expect(
        (
          await db.pool.query(
            "select column_name from information_schema.columns where table_schema=$1 and table_name='users' and column_name='password_hash'",
            [db.schema],
          )
        ).rowCount,
      ).toBe(0);
      expect(
        (await db.pool.query("select to_regclass('schema_migrations') as ledger")).rows[0].ledger,
      ).toBeNull();
    } finally {
      await db.close();
    }
  });
  it('rolls back DDL and migration history together on an injected failure', async () => {
    const db = await isolatedDatabase();
    let folder: string | undefined;
    try {
      folder = await mkdtemp(resolve(tmpdir(), 'vivu-migration-'));
      await journal(folder, ['001_probe', '002_fail']);
      await writeFile(resolve(folder, '001_probe.sql'), 'create table rollback_probe(id int)');
      await writeFile(resolve(folder, '002_fail.sql'), 'select this_function_does_not_exist()');
      await expect(migrate(db.pool, folder)).rejects.toThrow();
      expect(
        (await db.pool.query("select to_regclass('rollback_probe') as probe")).rows[0].probe,
      ).toBeNull();
      expect(
        (await db.pool.query("select to_regclass('schema_migrations') as ledger")).rows[0].ledger,
      ).toBeNull();
    } finally {
      await db.close();
      if (folder) {
        await removeMigrationFixture(folder);
      }
    }
  });
  it('accepts LF/CRLF equivalents and legacy checksums, but still rejects SQL edits', async () => {
    const db = await isolatedDatabase();
    let folder: string | undefined;
    const lf = 'create table newline_probe(id int);\n-- migration newline fixture\n';
    const crlf = lf.replaceAll('\n', '\r\n'),
      hash = (value: string) => createHash('sha256').update(value).digest('hex');
    try {
      folder = await mkdtemp(resolve(tmpdir(), 'vivu-migration-'));
      await journal(folder, ['001_probe']);
      await writeFile(resolve(folder, '001_probe.sql'), crlf);
      await migrate(db.pool, folder);
      await db.pool.query('update drizzle.__drizzle_migrations set hash=$1', [hash(crlf)]);
      const appliedAt = (await db.pool.query('select created_at from drizzle.__drizzle_migrations'))
        .rows[0].created_at;
      await writeFile(resolve(folder, '001_probe.sql'), lf);
      await expect(migrate(db.pool, folder)).resolves.toBeUndefined();
      const row = (await db.pool.query('select * from drizzle.__drizzle_migrations')).rows[0];
      expect(row.hash).toBe(hash(lf));
      expect(row.created_at).toEqual(appliedAt);
      await writeFile(resolve(folder, '001_probe.sql'), lf.replace('id int', 'id text'));
      await expect(migrate(db.pool, folder)).rejects.toThrow('Applied migration was changed');
    } finally {
      await db.close();
      if (folder) {
        await removeMigrationFixture(folder);
      }
    }
  });
});
