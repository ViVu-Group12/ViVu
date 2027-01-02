import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { digest } from '../src/accounts/repository.js';
import { SessionService } from '../src/accounts/sessions.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { splitEqualVnd } from '../src/expenses/vnd.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

describe('VND equal-split helper', () => {
  it('US016-AC01 & AC02: allocates remainder deterministically by ascending memberId', () => {
    const ids = [
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    ];
    expect(splitEqualVnd(100000n, ids)).toEqual([
      { memberId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', amount: 33334n },
      { memberId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', amount: 33333n },
      { memberId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', amount: 33333n },
    ]);
    expect(splitEqualVnd(2n, ids)).toEqual([
      { memberId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', amount: 1n },
      { memberId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', amount: 1n },
      { memberId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', amount: 0n },
    ]);
  });
});

databaseDescribe('US015 and US016 real SessionGuard 401 enforcement', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  let ownerId: string;
  let tripId: string;
  let memberId: string;
  let expenseId: string;
  const origSecret = process.env.AUTH_SECRET;

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'test-expenses-auth-secret-0123456789abcdef0123456789';
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({
        pool: fixture.pool,
        orm: db.orm,
        transaction: db.transaction.bind(db),
        ormTransaction: db.ormTransaction.bind(db),
      })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    await fixture?.close();
    if (origSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = origSecret;
  });

  beforeEach(async () => {
    await fixture.pool.query('truncate users cascade');
    ownerId = randomUUID();
    tripId = randomUUID();
    memberId = randomUUID();
    expenseId = randomUUID();
    await fixture.pool.query(
      "insert into users(id, email, display_name, email_verified_at, auth_method, password_hash) values ($1, $2, 'Auth Owner', now(), 'password', 'fixture')",
      [ownerId, `${ownerId}@example.com`],
    );
    await fixture.pool.query(
      "insert into trips(id,owner_id,title,destination,start_date,end_date,timezone) values($1,$2,'Auth Trip','Hue','2026-12-01','2026-12-02','Asia/Ho_Chi_Minh')",
      [tripId, ownerId],
    );
    await fixture.pool.query(
      "insert into trip_members(id,trip_id,user_id,role,active) values($1,$2,$3,'OWNER',true)",
      [memberId, tripId, ownerId],
    );
    await fixture.pool.query(
      "insert into expenses(id,trip_id,payer_member_id,amount_vnd,description,incurred_on) values($1,$2,$3,10000,'Coffee','2026-12-01')",
      [expenseId, tripId, memberId],
    );
    await fixture.pool.query(
      'insert into expense_shares(trip_id,expense_id,member_id,amount_vnd) values($1,$2,$3,10000)',
      [tripId, expenseId, memberId],
    );
  });

  it('returns 401 across all 8 financial endpoints for missing, invalid, revoked, and expired sessions', async () => {
    const sessions = app.get(SessionService);
    const valid = await sessions.create(ownerId, false);
    const revoked = await sessions.create(ownerId, false);
    await sessions.logout(revoked.token);
    const expired = await sessions.create(ownerId, false);
    await fixture.pool.query(
      "update sessions set expires_at = now() - interval '1 minute' where token_hash = $1",
      [digest(expired.token)],
    );

    const expensePayload = {
      amount: '5000',
      description: 'Tea',
      participantMemberIds: [memberId],
      incurredOn: '2026-12-01',
    };
    const endpoints: Array<{ path: string; method: string; body?: unknown }> = [
      { path: `/api/v1/trips/${tripId}/budget`, method: 'GET' },
      {
        path: `/api/v1/trips/${tripId}/budget`,
        method: 'PATCH',
        body: { budget: '10000', expectedVersion: 0 },
      },
      { path: `/api/v1/trips/${tripId}/participants`, method: 'GET' },
      { path: `/api/v1/trips/${tripId}/expenses`, method: 'GET' },
      { path: `/api/v1/trips/${tripId}/expenses`, method: 'POST', body: expensePayload },
      {
        path: `/api/v1/trips/${tripId}/expenses/${expenseId}`,
        method: 'PATCH',
        body: expensePayload,
      },
      { path: `/api/v1/trips/${tripId}/expenses/${expenseId}`, method: 'DELETE' },
      { path: `/api/v1/trips/${tripId}/balances`, method: 'GET' },
    ];

    const unauthCookies: Array<string | undefined> = [
      undefined,
      'vivu.sid=invalid-session-token',
      `vivu.sid=${revoked.token}`,
      `vivu.sid=${expired.token}`,
    ];

    for (const cookie of unauthCookies) {
      for (const endpoint of endpoints) {
        const res = await fetch(`${base}${endpoint.path}`, {
          method: endpoint.method,
          headers: {
            Origin: 'http://127.0.0.1:5173',
            'X-Vivu-Request': '1',
            ...(cookie ? { Cookie: cookie } : {}),
            ...(endpoint.body === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          ...(endpoint.body === undefined ? {} : { body: JSON.stringify(endpoint.body) }),
        });
        expect(res.status).toBe(401);
      }
    }

    // Valid session succeeds through the real SessionGuard
    const okBudget = await fetch(`${base}/api/v1/trips/${tripId}/budget`, {
      headers: {
        Origin: 'http://127.0.0.1:5173',
        Cookie: `vivu.sid=${valid.token}`,
      },
    });
    expect(okBudget.status).toBe(200);
    expect(await okBudget.json()).toMatchObject({
      id: tripId,
      budget: null,
      totalSpent: '10000',
      version: 0,
    });
  });
});

databaseDescribe('US015 and US016 trip budgets, expenses, and VND balances', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  let principal: string;
  let owner: string, editor: string, viewer: string, outsider: string;
  let trip: string, otherTrip: string;
  let mOwner: string, mEditor: string, mViewer: string, mOther: string;
  const origSecret = process.env.AUTH_SECRET;

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'test-expenses-secret-0123456789abcdef0123456789';
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({
        pool: fixture.pool,
        orm: db.orm,
        transaction: db.transaction.bind(db),
        ormTransaction: db.ormTransaction.bind(db),
      })
      .overrideGuard(SessionGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().principal = { id: principal, role: 'TRAVELER' };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    await fixture?.close();
    if (origSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = origSecret;
  });

  beforeEach(async () => {
    await fixture.pool.query('truncate users cascade');
    // Sort UUIDs deterministically for ascending memberId tests (AC01/AC02)
    mOwner = '10000000-0000-4000-8000-000000000001';
    mEditor = '20000000-0000-4000-8000-000000000002';
    mViewer = '30000000-0000-4000-8000-000000000003';
    mOther = '40000000-0000-4000-8000-000000000004';
    [owner, editor, viewer, outsider] = Array.from({ length: 4 }, () => randomUUID());
    principal = owner;
    for (const [id, name] of [
      [owner, 'Owner User'],
      [editor, 'Editor User'],
      [viewer, 'Viewer User'],
      [outsider, 'Outsider User'],
    ]) {
      await fixture.pool.query('insert into users(id, email, display_name) values ($1, $2, $3)', [
        id,
        `${id}@example.com`,
        name,
      ]);
    }
    [trip, otherTrip] = [randomUUID(), randomUUID()];
    await fixture.pool.query(
      "insert into trips(id,owner_id,title,destination,start_date,end_date,timezone) values($1,$2,'Hoi An Trip','Hoi An','2026-12-01','2026-12-03','Asia/Ho_Chi_Minh')",
      [trip, owner],
    );
    await fixture.pool.query(
      "insert into trips(id,owner_id,title,destination,start_date,end_date,timezone) values($1,$2,'Other Trip','Hue','2026-12-01','2026-12-03','Asia/Ho_Chi_Minh')",
      [otherTrip, outsider],
    );
    await fixture.pool.query(
      "insert into trip_members(id,trip_id,user_id,role,active) values($1,$2,$3,'OWNER',true),($4,$2,$5,'EDITOR',true),($6,$2,$7,'VIEWER',true),($8,$9,$10,'OWNER',true)",
      [mOwner, trip, owner, mEditor, editor, mViewer, viewer, mOther, otherTrip, outsider],
    );
  });

  const call = (
    path: string,
    method = 'GET',
    body?: unknown,
    targetTrip = trip,
    headers: Record<string, string> = {},
  ) =>
    fetch(`${base}/api/v1/trips/${targetTrip}${path}`, {
      method,
      headers: {
        Origin: 'http://127.0.0.1:5173',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        'X-Vivu-Request': '1',
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  it('lists exact budget limits only for active members and preserves zero on detail', async () => {
    const read = (suffix = '') =>
      fetch(base + '/api/trips' + suffix, {
        headers: { Origin: 'http://127.0.0.1:5173', 'X-Vivu-Request': '1' },
      });
    expect(await (await read()).json()).toMatchObject({ items: [{ id: trip, budget: null }] });
    expect((await call('/budget', 'PATCH', { budget: '0', expectedVersion: 0 })).status).toBe(200);
    principal = viewer;
    expect(await (await read('/' + trip)).json()).toMatchObject({ id: trip, budget: '0' });
    await fixture.pool.query('update trips set budget_vnd=$1 where id=$2', [
      '9007199254740993',
      trip,
    ]);
    expect(await (await read()).json()).toMatchObject({
      items: [{ id: trip, budget: '9007199254740993' }],
    });
    principal = outsider;
    expect((await read('/' + trip)).status).toBe(404);
    expect(await (await read()).json()).toMatchObject({ items: [{ id: otherTrip, budget: null }] });
  });

  it('US015-AC01 & AC03: Owner updates/clears budget with expectedVersion locking, records shared expenses atomically, and persists over-budget spend', async () => {
    const initialBudget = await (await call('/budget')).json();
    expect(initialBudget).toEqual({ id: trip, budget: null, totalSpent: '0', version: 0 });

    const budgetRes = await call('/budget', 'PATCH', { budget: '50000', expectedVersion: 0 });
    expect(budgetRes.status).toBe(200);
    expect(await budgetRes.json()).toMatchObject({ id: trip, budget: '50000', version: 1 });

    // Itinerary read must serialize non-null BigInt budget_vnd cleanly without 500
    const itineraryRes = await fetch(`${base}/api/trips/${trip}/itinerary`, {
      headers: { Origin: 'http://127.0.0.1:5173', 'X-Vivu-Request': '1' },
    });
    expect(itineraryRes.status).toBe(200);
    expect(await itineraryRes.json()).toMatchObject({ id: trip, budget: '50000' });

    // Stale expectedVersion rejected with 409 and zero mutation
    const staleRes = await call('/budget', 'PATCH', { budget: '75000', expectedVersion: 0 });
    expect(staleRes.status).toBe(409);
    expect(await staleRes.json()).toMatchObject({ code: 'STALE_TRIP_VERSION' });
    expect(
      (
        await fixture.pool.query('select budget_vnd::text, version from trips where id = $1', [
          trip,
        ])
      ).rows[0],
    ).toEqual({ budget_vnd: '50000', version: 1 });

    const createdRes = await call('/expenses', 'POST', {
      amount: '100000',
      description: '  Cao lau dinner  ',
      participantMemberIds: [mViewer, mOwner, mEditor],
      incurredOn: '2026-12-01',
    });
    expect(createdRes.status).toBe(201);
    const created = await createdRes.json();
    expect(created).toMatchObject({
      tripId: trip,
      payerMemberId: mOwner,
      amount: '100000',
      description: 'Cao lau dinner',
      incurredOn: '2026-12-01',
      shares: [
        { memberId: mOwner, amount: '33334' },
        { memberId: mEditor, amount: '33333' },
        { memberId: mViewer, amount: '33333' },
      ],
    });
    expect(
      created.shares.reduce((s: bigint, x: { amount: string }) => s + BigInt(x.amount), 0n),
    ).toBe(100000n);

    // Clear budget back to null, set to "0", then re-set to a positive cap
    const clearRes = await call('/budget', 'PATCH', { budget: null, expectedVersion: 1 });
    expect(clearRes.status).toBe(200);
    expect(await clearRes.json()).toMatchObject({ id: trip, budget: null, version: 2 });
    expect(await (await call('/budget')).json()).toEqual({
      id: trip,
      budget: null,
      totalSpent: '100000',
      version: 2,
    });

    const zeroRes = await call('/budget', 'PATCH', { budget: '0', expectedVersion: 2 });
    expect(zeroRes.status).toBe(200);
    expect(await zeroRes.json()).toMatchObject({ id: trip, budget: '0', version: 3 });

    const resetRes = await call('/budget', 'PATCH', { budget: '250000', expectedVersion: 3 });
    expect(resetRes.status).toBe(200);
    expect(await resetRes.json()).toMatchObject({ id: trip, budget: '250000', version: 4 });

    // Invalid PATCH /budget inputs rejected with 400 and zero mutation
    const invalidBudgetPayloads: unknown[] = [
      { budget: '', expectedVersion: 4 },
      { budget: '-1', expectedVersion: 4 },
      { budget: '12.5', expectedVersion: 4 },
      { budget: '9223372036854775808', expectedVersion: 4 },
      { budget: 1000, expectedVersion: 4 },
      { expectedVersion: 4 },
      { budget: '1000' },
      { budget: '1000', expectedVersion: -1 },
      { budget: '1000', expectedVersion: '4' },
      { budget: '1000', expectedVersion: 4, extraField: true },
    ];
    for (const payload of invalidBudgetPayloads) {
      const res = await call('/budget', 'PATCH', payload);
      expect(res.status).toBe(400);
    }
    expect(
      (
        await fixture.pool.query('select budget_vnd::text, version from trips where id = $1', [
          trip,
        ])
      ).rows[0],
    ).toEqual({ budget_vnd: '250000', version: 4 });

    const historyRes = await call('/expenses');
    expect(historyRes.status).toBe(200);
    expect(await historyRes.json()).toMatchObject({ page: 1, pageSize: 20, total: 1 });
  });

  it('US015-AC02: rejects invalid payloads, boundaries, malformed UUIDs, missing/cross-trip expenses, and cross-trip SQL inserts via composite FKs', async () => {
    const tooManyParticipants = Array.from({ length: 201 }, () => randomUUID());
    const invalidPayloads = [
      {
        amount: '1000',
        description: 'Cross-trip payer',
        payerMemberId: mOther,
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Cross-trip participant',
        participantMemberIds: [mOwner, mOther],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Empty participants',
        participantMemberIds: [],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Duplicate participants',
        participantMemberIds: [mOwner, mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Too many participants',
        participantMemberIds: tooManyParticipants,
        incurredOn: '2026-12-01',
      },
      {
        amount: '0',
        description: 'Zero VND',
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '100.5',
        description: 'Decimal VND',
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '9223372036854775808',
        description: 'Over BIGINT max',
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Bad date',
        participantMemberIds: [mOwner],
        incurredOn: '2026-02-30',
      },
      {
        amount: '1000',
        description: '   ',
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'a'.repeat(501),
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Malformed payer UUID',
        payerMemberId: 'not-a-uuid',
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
    ];
    for (const payload of invalidPayloads) {
      const res = await call('/expenses', 'POST', payload);
      expect(res.status).toBe(400);
    }

    // Malformed UUID path params return 400
    expect((await call('/budget', 'GET', undefined, 'not-a-uuid')).status).toBe(400);
    expect((await call('/participants', 'GET', undefined, 'not-a-uuid')).status).toBe(400);
    expect((await call('/expenses/not-a-uuid', 'DELETE')).status).toBe(400);
    expect(
      (
        await call('/expenses/not-a-uuid', 'PATCH', {
          amount: '1000',
          description: 'Malformed id',
          participantMemberIds: [mOwner],
          incurredOn: '2026-12-01',
        })
      ).status,
    ).toBe(400);

    // Invalid pagination bounds return 400
    expect((await call('/expenses?page=0&pageSize=20')).status).toBe(400);
    expect((await call('/expenses?page=1&pageSize=101')).status).toBe(400);
    expect((await call('/balances?page=0&pageSize=20')).status).toBe(400);
    expect((await call('/balances?page=1&pageSize=101')).status).toBe(400);

    expect((await fixture.pool.query('select count(*)::int as n from expenses')).rows[0].n).toBe(0);
    expect(
      (await fixture.pool.query('select count(*)::int as n from expense_shares')).rows[0].n,
    ).toBe(0);

    // 500-char description boundary succeeds
    const valid = {
      amount: '1000',
      description: 'x'.repeat(500),
      participantMemberIds: [mOwner],
      incurredOn: '2026-12-01',
    };
    const createdRes = await call('/expenses', 'POST', valid);
    expect(createdRes.status).toBe(201);
    const created = await createdRes.json();

    // Missing and cross-trip expenseId return 404
    const missingId = randomUUID();
    expect((await call(`/expenses/${missingId}`, 'PATCH', valid)).status).toBe(404);
    expect((await call(`/expenses/${missingId}`, 'DELETE')).status).toBe(404);
    principal = outsider;
    expect((await call(`/expenses/${created.id}`, 'PATCH', valid, otherTrip)).status).toBe(404);
    expect((await call(`/expenses/${created.id}`, 'DELETE', undefined, otherTrip)).status).toBe(
      404,
    );
    principal = owner;

    // Database-level composite FKs reject cross-trip SQL inserts (23503)
    await expect(
      fixture.pool.query(
        "insert into expenses(trip_id,payer_member_id,amount_vnd,description,incurred_on) values($1,$2,1000,'Cross-trip SQL payer','2026-12-01')",
        [trip, mOther],
      ),
    ).rejects.toMatchObject({
      code: '23503',
      constraint: 'expenses_trip_payer_member_fkey',
    });
    await expect(
      fixture.pool.query(
        'insert into expense_shares(trip_id,expense_id,member_id,amount_vnd) values($1,$2,$3,500)',
        [trip, created.id, mOther],
      ),
    ).rejects.toMatchObject({
      code: '23503',
      constraint: 'expense_shares_trip_member_fkey',
    });
    await expect(
      fixture.pool.query(
        'insert into expense_shares(trip_id,expense_id,member_id,amount_vnd) values($1,$2,$3,500)',
        [otherTrip, created.id, mOther],
      ),
    ).rejects.toMatchObject({
      code: '23503',
      constraint: 'expense_shares_trip_expense_fkey',
    });
  });

  it('US015-AC04: protects budgets and other members’ edits, denies outsiders (404), and enforces CSRF', async () => {
    const valid = {
      amount: '50000',
      description: 'Hotel',
      participantMemberIds: [mOwner, mEditor],
      incurredOn: '2026-12-01',
    };
    const seed = await (await call('/expenses', 'POST', valid)).json();

    for (const nonOwner of [editor, viewer]) {
      principal = nonOwner;
      const patchBudget = await call('/budget', 'PATCH', { budget: '1000', expectedVersion: 0 });
      expect(patchBudget.status).toBe(403);
      expect(await patchBudget.json()).toMatchObject({ code: 'OWNER_ONLY_FINANCIAL_WRITE' });

      expect((await call(`/expenses/${seed.id}`, 'PATCH', valid)).status).toBe(403);
      if (nonOwner === viewer) {
        expect((await call(`/expenses/${seed.id}`, 'DELETE')).status).toBe(403);
      }

      // Read access remains allowed for active Editor & Viewer
      expect((await call('/budget')).status).toBe(200);
      expect((await call('/participants')).status).toBe(200);
      expect((await call('/expenses')).status).toBe(200);
      expect((await call('/balances')).status).toBe(200);
    }

    // Verify zero DB mutation after all denied writes
    expect(
      (await fixture.pool.query('select budget_vnd, version from trips where id = $1', [trip]))
        .rows[0],
    ).toEqual({ budget_vnd: null, version: 0 });
    expect(
      (
        await fixture.pool.query(
          'select description, amount_vnd::text from expenses where trip_id = $1',
          [trip],
        )
      ).rows,
    ).toEqual([{ description: 'Hotel', amount_vnd: '50000' }]);

    principal = outsider;
    expect((await call('/budget')).status).toBe(404);
    expect((await call('/participants')).status).toBe(404);
    expect((await call('/expenses')).status).toBe(404);
    expect((await call('/balances')).status).toBe(404);
    expect((await call('/budget', 'PATCH', { budget: '1000', expectedVersion: 0 })).status).toBe(
      404,
    );
    expect((await call('/expenses', 'POST', valid)).status).toBe(404);
    expect((await call(`/expenses/${seed.id}`, 'PATCH', valid)).status).toBe(404);
    expect((await call(`/expenses/${seed.id}`, 'DELETE')).status).toBe(404);

    // Untrusted browser origin CSRF rejected
    principal = owner;
    expect(
      (
        await call('/budget', 'PATCH', { budget: '1000', expectedVersion: 0 }, trip, {
          Origin: 'https://evil.example',
          Cookie: 'session=abc',
        })
      ).status,
    ).toBe(403);
  });

  it('US015-AC05..08: binds every payment to its payer and rechecks delete rights', async () => {
    async function storedState() {
      const expenses = await fixture.pool.query(
        'select * from expenses where trip_id = $1 order by id',
        [trip],
      );
      const shares = await fixture.pool.query(
        'select * from expense_shares where trip_id = $1 order by expense_id, member_id',
        [trip],
      );
      const budget = await call('/budget');
      expect(budget.status).toBe(200);
      return {
        expenses: expenses.rows,
        shares: shares.rows,
        totalSpent: (await budget.json()).totalSpent,
      };
    }

    const input = {
      amount: '900',
      description: 'Taxi',
      participantMemberIds: [mOwner, mViewer],
      incurredOn: '2026-12-01',
    };
    for (const [user, memberId] of [
      [owner, mOwner],
      [editor, mEditor],
      [viewer, mViewer],
    ]) {
      principal = user;
      expect((await (await call('/participants')).json()).currentMemberId).toBe(memberId);
      expect((await call('/expenses', 'POST', { ...input, payerMemberId: mEditor })).status).toBe(
        400,
      );
      const result = await call('/expenses', 'POST', input);
      expect(result.status).toBe(201);
      const expense = await result.json();
      expect(expense.payerMemberId).toBe(memberId);
      const path = `/expenses/${expense.id}`;
      const created = await storedState();
      expect(
        (await call(path, 'PATCH', { ...input, amount: '1500', payerMemberId: mViewer })).status,
      ).toBe(400);
      expect(await storedState()).toEqual(created);
      expect((await call(path, 'PATCH', { ...input, amount: '1200' })).status).toBe(200);
      const edited = await storedState();
      for (const other of [owner, editor, viewer].filter((id) => id !== user)) {
        principal = other;
        expect((await call(path, 'PATCH', input)).status).toBe(403);
        expect(await storedState()).toEqual(edited);
      }
      principal = user;
      expect((await call(path, 'DELETE')).status).toBe(204);
    }
    principal = viewer;
    const first = await (await call('/expenses', 'POST', input)).json();
    const second = await (await call('/expenses', 'POST', input)).json();
    principal = owner;
    expect((await call(`/expenses/${first.id}`, 'DELETE')).status).toBe(204);
    principal = editor;
    await fixture.pool.query("update trip_members set role='VIEWER' where id=$1", [mEditor]);
    const beforeDelete = await storedState();
    expect((await call(`/expenses/${second.id}`, 'DELETE')).status).toBe(403);
    expect(await storedState()).toEqual(beforeDelete);
    await fixture.pool.query("update trip_members set role='EDITOR' where id=$1", [mEditor]);
    expect((await call(`/expenses/${second.id}`, 'DELETE')).status).toBe(204);
    expect((await (await call('/budget')).json()).totalSpent).toBe('0');
  });

  it('US016-AC01..AC05: computes exact BigInt balances with server groupNet across pages, preserves deactivated historical members on edit, and updates/deletes atomically', async () => {
    // Also add a departed member who never participated in any expense
    const departedUser = randomUUID();
    const mDeparted = '35000000-0000-4000-8000-000000000005';
    await fixture.pool.query('insert into users(id, email, display_name) values ($1, $2, $3)', [
      departedUser,
      `${departedUser}@example.com`,
      'Departed User',
    ]);
    await fixture.pool.query(
      "insert into trip_members(id,trip_id,user_id,role,active) values($1,$2,$3,'VIEWER',false)",
      [mDeparted, trip, departedUser],
    );

    const e1 = await (
      await call('/expenses', 'POST', {
        amount: '100000',
        description: 'Dinner 1',
        participantMemberIds: [mOwner, mEditor, mViewer],
        incurredOn: '2026-12-01',
      })
    ).json();
    principal = viewer;
    const e2 = await (
      await call('/expenses', 'POST', {
        amount: '2',
        description: 'Mint candy',
        participantMemberIds: [mOwner, mEditor, mViewer],
        incurredOn: '2026-12-02',
      })
    ).json();
    principal = owner;
    // Also test > Number.MAX_SAFE_INTEGER precision
    const e3 = await (
      await call('/expenses', 'POST', {
        amount: '9007199254740995',
        description: 'Charter deposit',
        participantMemberIds: [mOwner, mEditor],
        incurredOn: '2026-12-02',
      })
    ).json();
    expect(e2.shares.map((s: { amount: string }) => s.amount)).toEqual(['1', '1', '0']);
    expect(e3.amount).toBe('9007199254740995');

    // Deactivate mViewer after expense creation (US016-AC04)
    await fixture.pool.query('update trip_members set active = false where id = $1', [mViewer]);

    // Deactivated viewer gets 404 on ALL private read and write routes
    principal = viewer;
    expect((await call('/budget')).status).toBe(404);
    expect((await call('/participants')).status).toBe(404);
    expect((await call('/expenses')).status).toBe(404);
    expect((await call('/balances')).status).toBe(404);
    expect((await call('/budget', 'PATCH', { budget: '100', expectedVersion: 0 })).status).toBe(
      404,
    );
    principal = owner;

    // Deactivated member cannot be added to NEW expenses
    expect(
      (
        await call('/expenses', 'POST', {
          amount: '1000',
          description: 'Rejected after leave',
          participantMemberIds: [mOwner, mViewer],
          incurredOn: '2026-12-02',
        })
      ).status,
    ).toBe(400);

    const historical = {
      amount: '100000',
      description: 'Dinner updated',
      participantMemberIds: [mOwner, mEditor, mViewer],
      incurredOn: '2026-12-01',
    };
    principal = viewer;
    expect((await call(`/expenses/${e2.id}`, 'PATCH', historical)).status).toBe(404);
    expect((await call(`/expenses/${e2.id}`, 'DELETE')).status).toBe(404);
    expect((await call('/expenses', 'POST', historical)).status).toBe(404);
    principal = owner;
    expect((await call(`/expenses/${e2.id}`, 'PATCH', historical)).status).toBe(403);
    const editedHistorical = await call(`/expenses/${e1.id}`, 'PATCH', historical);
    expect(editedHistorical.status).toBe(200);
    expect((await editedHistorical.json()).shares).toEqual(e1.shares);
    const addInactiveRes = await call(`/expenses/${e1.id}`, 'PATCH', {
      ...historical,
      participantMemberIds: [mOwner, mEditor, mViewer, mDeparted],
    });
    expect(addInactiveRes.status).toBe(400);
    expect(await addInactiveRes.json()).toMatchObject({ code: 'INVALID_EXPENSE_PARTICIPANTS' });

    // Paginated /expenses works across pages
    const expPage1 = await (await call('/expenses?page=1&pageSize=2')).json();
    const expPage2 = await (await call('/expenses?page=2&pageSize=2')).json();
    expect(expPage1).toMatchObject({ page: 1, pageSize: 2, total: 3 });
    expect(expPage1.items).toHaveLength(2);
    expect(expPage2).toMatchObject({ page: 2, pageSize: 2, total: 3 });
    expect(expPage2.items).toHaveLength(1);

    // Paginated /balances returns server-computed trip groupNet === '0' on every page (even when a page slice doesn't cancel out)
    const balPage1 = await (await call('/balances?page=1&pageSize=2')).json();
    const balPage2 = await (await call('/balances?page=2&pageSize=2')).json();
    const balPageEmpty = await (await call('/balances?page=99&pageSize=2')).json();
    expect(balPage1).toMatchObject({ page: 1, pageSize: 2, total: 3, groupNet: '0' });
    expect(balPage1.items).toHaveLength(2);
    expect(balPage2).toMatchObject({ page: 2, pageSize: 2, total: 3, groupNet: '0' });
    expect(balPage2.items).toHaveLength(1);
    expect(BigInt(balPage2.items[0].balance)).not.toBe(0n);
    expect(balPageEmpty).toEqual({ page: 99, pageSize: 2, total: 3, groupNet: '0', items: [] });

    // Full-trip balances still include mViewer and sum strictly to zero
    const bal1 = await (await call('/balances')).json();
    expect(bal1.items).toHaveLength(3);
    expect(bal1.groupNet).toBe('0');
    const sum1 = bal1.items.reduce(
      (s: bigint, item: { balance: string }) => s + BigInt(item.balance),
      0n,
    );
    expect(sum1).toBe(0n);

    // Owner edits e3 and deletes e1 (US016-AC05)
    const edited = await call(`/expenses/${e3.id}`, 'PATCH', {
      amount: '60000',
      description: 'Updated deposit',
      participantMemberIds: [mOwner, mEditor],
      incurredOn: '2026-12-03',
    });
    expect(edited.status).toBe(200);
    expect((await edited.json()).shares).toEqual([
      { memberId: mOwner, amount: '30000' },
      { memberId: mEditor, amount: '30000' },
    ]);
    expect((await call(`/expenses/${e1.id}`, 'DELETE')).status).toBe(204);

    // Verify historical e2 stored shares untouched after deactivation + balances reconcile & sum to 0
    const bal2 = await (await call('/balances')).json();
    expect(bal2.groupNet).toBe('0');
    expect(bal2.items).toEqual([
      { memberId: mOwner, paid: '60000', allocated: '30001', balance: '29999' },
      { memberId: mEditor, paid: '0', allocated: '30001', balance: '-30001' },
      { memberId: mViewer, paid: '2', allocated: '0', balance: '2' },
    ]);
    const sum2 = bal2.items.reduce(
      (s: bigint, item: { balance: string }) => s + BigInt(item.balance),
      0n,
    );
    expect(sum2).toBe(0n);

    // Verify server-computed totalSpent on GET /budget across all expenses
    const budgetSummary = await (await call('/budget')).json();
    expect(budgetSummary.totalSpent).toBe('60002');

    // PostgreSQL 16 reports a foreign key violation (23503), while 18 reports a restrict violation (23001).
    await expect(
      fixture.pool.query('delete from trip_members where id = $1', [mViewer]),
    ).rejects.toMatchObject({
      code: expect.stringMatching(/^(23001|23503)$/),
      constraint: expect.stringMatching(
        /^(expense_shares_trip_member_fkey|expenses_trip_payer_member_fkey)$/,
      ),
    });
    expect((await (await call('/balances')).json()).items).toEqual(bal2.items);

    // Deleting the Trip via HTTP DELETE /api/trips/:tripId deletes expenses first and cascades cleanly
    const delTrip = await fetch(`${base}/api/trips/${trip}`, {
      method: 'DELETE',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'X-ViVu-Request': '1',
        'X-Confirm-Delete': trip,
      },
    });
    expect(delTrip.status).toBe(204);
    expect((await fixture.pool.query('select count(*)::int as n from expenses')).rows[0].n).toBe(0);
    expect(
      (await fixture.pool.query('select count(*)::int as n from expense_shares')).rows[0].n,
    ).toBe(0);
  });
});
