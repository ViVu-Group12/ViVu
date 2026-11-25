import { beforeAll, afterAll, beforeEach, afterEach, describe, it, expect } from '@jest/globals';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { parseEnv } from 'node:util';
import { drizzle } from 'drizzle-orm/node-postgres';
import { TripsService } from '../src/trips/trips.service.js';
import { CreateTripDto } from '../src/trips/dto.js';
import { validateSync } from 'class-validator';

const expectedMigrationCount = JSON.parse(
  readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url), 'utf8'),
).entries.length;

let localTestUrl: string | undefined;
try {
  localTestUrl = parseEnv(
    readFileSync(new URL('../../../.env', import.meta.url), 'utf8'),
  ).TEST_DATABASE_URL;
} catch {
  /* CI provides TEST_DATABASE_URL explicitly. */
}
const url = process.env.TEST_DATABASE_URL || localTestUrl;
const integration = url ? describe : describe.skip;
const script = fileURLToPath(new URL('../scripts/migrate.cjs', import.meta.url));
const legacy = readFileSync(new URL('../migrations/001_trip_crud.sql', import.meta.url), 'utf8');
let admin: Pool, db: Pool, name: string, connection: string;
function runMigration(): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], {
      env: { ...process.env, DATABASE_URL: connection, ALLOW_AUTH_SCHEMA_UPGRADE: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });
}
async function runSuccessfully() {
  const result = await runMigration();
  if (result.code !== 0) throw new Error(result.output);
  return result;
}
integration('Drizzle adoption against disposable PostgreSQL databases', () => {
  beforeAll(() => {
    const parent = new URL(url!);
    if (
      !['localhost', '127.0.0.1', '::1'].includes(parent.hostname) ||
      !parent.pathname.endsWith('_test')
    )
      throw new Error('Use a local TEST_DATABASE_URL ending in _test; its role needs CREATEDB.');
    admin = new Pool({ connectionString: url, max: 1 });
  });
  beforeEach(async () => {
    name = 'vivu_drizzle_test_' + randomUUID().replaceAll('-', '');
    await admin.query(`create database "${name}"`);
    const target = new URL(url!);
    target.pathname = '/' + name;
    connection = target.toString();
    db = new Pool({ connectionString: connection, max: 2 });
  });
  afterEach(async () => {
    await db?.end();
    if (!/^vivu_drizzle_test_[a-f0-9]{32}$/.test(name)) throw new Error('Unsafe cleanup name');
    await admin.query(`drop database "${name}"`);
  });
  afterAll(async () => {
    await admin?.end();
  });
  async function journalRows() {
    const exists = (await db.query("select to_regclass('drizzle.__drizzle_migrations') as name"))
      .rows[0].name;
    return exists
      ? (await db.query('select count(*)::int as n from drizzle.__drizzle_migrations')).rows[0].n
      : 0;
  }
  it('creates a fresh schema and is repeatable', async () => {
    await runSuccessfully();
    await runSuccessfully();
    expect(await journalRows()).toBe(expectedMigrationCount);
    expect(
      (await db.query("select count(*)::int as n from pg_tables where schemaname='public'")).rows[0]
        .n,
    ).toBe(14);
  });
  it('adopts a complete legacy schema without changing stored rows', async () => {
    await db.query(legacy);
    await db.query("insert into users(email) values('kept@example.com')");
    await runSuccessfully();
    await runSuccessfully();
    expect((await db.query('select email from users')).rows).toEqual([
      { email: 'kept@example.com' },
    ]);
    expect(await journalRows()).toBe(expectedMigrationCount);
  });
  it('recovers a complete legacy schema with an empty journal', async () => {
    await db.query(legacy);
    await db.query(
      'create schema drizzle; create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint)',
    );
    const result = await runMigration();
    expect(result).toMatchObject({ code: 0 });
    expect(await journalRows()).toBe(expectedMigrationCount);
    expect(await runMigration()).toMatchObject({ code: 0 });
  });
  it('persists every inclusive day when accepted timestamps create and extend a Trip', async () => {
    await runSuccessfully();
    const user = (
      await db.query("insert into users(email) values('dates@example.com') returning id")
    ).rows[0];
    const orm = drizzle(db);
    const service = new TripsService({
      pool: db,
      orm,
      ormTransaction: (work: any) => orm.transaction(work),
    } as any);
    const input = Object.assign(new CreateTripDto(), {
      title: 'Hue',
      destination: 'Hue',
      startDate: '2026-12-01T23:00:00-07:00',
      endDate: '2026-12-03T00:00:00Z',
      timezone: 'UTC',
    });
    expect(validateSync(input)).toHaveLength(0);
    const trip = await service.create(user.id, input);
    expect(trip).toMatchObject({ startDate: '2026-12-01', endDate: '2026-12-03' });
    expect(
      (await db.query('select date::text from trip_days where trip_id=$1 order by date', [trip.id]))
        .rows,
    ).toEqual([{ date: '2026-12-01' }, { date: '2026-12-02' }, { date: '2026-12-03' }]);
    await service.update(user.id, trip.id, { endDate: '2026-12-04T00:00:00Z', expectedVersion: 0 });
    expect(
      (await db.query('select count(*)::int as n from trip_days where trip_id=$1', [trip.id]))
        .rows[0].n,
    ).toBe(4);
  });
  it('rolls back a failed journal insert and allows a later retry', async () => {
    await db.query(legacy);
    await db.query(`create schema drizzle; create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint);
      create function drizzle.reject_baseline() returns trigger language plpgsql as $$begin raise exception 'fixture insertion failure';end$$;
      create trigger reject_baseline before insert on drizzle.__drizzle_migrations for each row execute function drizzle.reject_baseline()`);
    expect((await runMigration()).code).toBe(1);
    expect(await journalRows()).toBe(0);
    await db.query('drop trigger reject_baseline on drizzle.__drizzle_migrations');
    await runSuccessfully();
    expect(await journalRows()).toBe(expectedMigrationCount);
  });
  it.each(['only-trips', 'missing-column', 'missing-owner-index', 'missing-foreign-key'])(
    'rejects %s without recording a baseline',
    async (kind) => {
      if (kind === 'only-trips') await db.query('create table trips(id uuid primary key)');
      else {
        await db.query(legacy);
        if (kind === 'missing-column') await db.query('alter table trips drop column timezone');
        if (kind === 'missing-owner-index') await db.query('drop index one_active_trip_owner');
        if (kind === 'missing-foreign-key')
          await db.query('alter table trip_days drop constraint trip_days_trip_id_fkey');
      }
      const result = await runMigration();
      expect(result.code).toBe(1);
      expect(result.output).toContain('Legacy schema');
      expect(await journalRows()).toBe(0);
      expect(
        (await db.query("select to_regclass('drizzle.__drizzle_migrations') as name")).rows[0].name,
      ).toBeNull();
      expect((await db.query("select to_regclass('public.trips') as name")).rows[0].name).toBe(
        'trips',
      );
    },
  );
  it('serializes simultaneous adoption and records one baseline', async () => {
    await db.query(legacy);
    const results = await Promise.all([runMigration(), runMigration()]);
    expect(results.map((result) => result.code)).toEqual([0, 0]);
    expect(await journalRows()).toBe(expectedMigrationCount);
  });
});
