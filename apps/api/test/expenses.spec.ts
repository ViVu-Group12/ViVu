import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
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

  it('US015-AC01 & AC03: Owner updates budget, records shared expenses atomically, and persists over-budget spend', async () => {
    const budgetRes = await call('/budget', 'PATCH', { budget: '50000' });
    expect(budgetRes.status).toBe(200);
    expect(await budgetRes.json()).toMatchObject({ id: trip, budget: '50000', version: 1 });

    const createdRes = await call('/expenses', 'POST', {
      amount: '100000',
      description: '  Cao lau dinner  ',
      payerMemberId: mEditor,
      participantMemberIds: [mViewer, mOwner, mEditor],
      incurredOn: '2026-12-01',
    });
    expect(createdRes.status).toBe(201);
    const created = await createdRes.json();
    expect(created).toMatchObject({
      tripId: trip,
      payerMemberId: mEditor,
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

    const historyRes = await call('/expenses');
    expect(historyRes.status).toBe(200);
    expect(await historyRes.json()).toMatchObject({ page: 1, pageSize: 20, total: 1 });
  });

  it('US015-AC02: rejects cross-trip members, empty participants, bad VND amounts, and invalid dates without partial writes', async () => {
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
        payerMemberId: mOwner,
        participantMemberIds: [mOwner, mOther],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Empty participants',
        payerMemberId: mOwner,
        participantMemberIds: [],
        incurredOn: '2026-12-01',
      },
      {
        amount: '0',
        description: 'Zero VND',
        payerMemberId: mOwner,
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '100.5',
        description: 'Decimal VND',
        payerMemberId: mOwner,
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '9223372036854775808',
        description: 'Over BIGINT max',
        payerMemberId: mOwner,
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
      {
        amount: '1000',
        description: 'Bad date',
        payerMemberId: mOwner,
        participantMemberIds: [mOwner],
        incurredOn: '2026-02-30',
      },
      {
        amount: '1000',
        description: '   ',
        payerMemberId: mOwner,
        participantMemberIds: [mOwner],
        incurredOn: '2026-12-01',
      },
    ];
    for (const payload of invalidPayloads) {
      const res = await call('/expenses', 'POST', payload);
      expect(res.status).toBe(400);
    }
    expect((await fixture.pool.query('select count(*)::int as n from expenses')).rows[0].n).toBe(0);
    expect(
      (await fixture.pool.query('select count(*)::int as n from expense_shares')).rows[0].n,
    ).toBe(0);
  });

  it('US015-AC04: denies Editor and Viewer financial writes (403), denies outsiders (404), and enforces CSRF', async () => {
    const valid = {
      amount: '50000',
      description: 'Hotel',
      payerMemberId: mOwner,
      participantMemberIds: [mOwner, mEditor],
      incurredOn: '2026-12-01',
    };
    const seed = await (await call('/expenses', 'POST', valid)).json();

    for (const nonOwner of [editor, viewer]) {
      principal = nonOwner;
      expect((await call('/budget', 'PATCH', { budget: '1000' })).status).toBe(403);
      expect((await call('/expenses', 'POST', valid)).status).toBe(403);
      expect((await call(`/expenses/${seed.id}`, 'PATCH', valid)).status).toBe(403);
      expect((await call(`/expenses/${seed.id}`, 'DELETE')).status).toBe(403);
      // Read access remains allowed for active Editor & Viewer
      expect((await call('/expenses')).status).toBe(200);
      expect((await call('/balances')).status).toBe(200);
    }

    principal = outsider;
    expect((await call('/expenses')).status).toBe(404);
    expect((await call('/balances')).status).toBe(404);
    expect((await call('/budget', 'PATCH', { budget: '1000' })).status).toBe(404);
    expect((await call('/expenses', 'POST', valid)).status).toBe(404);

    // Untrusted browser origin CSRF rejected
    principal = owner;
    expect(
      (
        await call('/budget', 'PATCH', { budget: '1000' }, trip, {
          Origin: 'https://evil.example',
          Cookie: 'session=abc',
        })
      ).status,
    ).toBe(403);
  });

  it('US016-AC01..AC05: computes exact BigInt balances summing to 0, preserves deactivated historical shares, and updates/deletes atomically', async () => {
    const e1 = await (
      await call('/expenses', 'POST', {
        amount: '100000',
        description: 'Dinner 1',
        payerMemberId: mOwner,
        participantMemberIds: [mOwner, mEditor, mViewer],
        incurredOn: '2026-12-01',
      })
    ).json();
    const e2 = await (
      await call('/expenses', 'POST', {
        amount: '2',
        description: 'Mint candy',
        payerMemberId: mViewer,
        participantMemberIds: [mOwner, mEditor, mViewer],
        incurredOn: '2026-12-02',
      })
    ).json();
    // Also test > Number.MAX_SAFE_INTEGER precision
    const e3 = await (
      await call('/expenses', 'POST', {
        amount: '9007199254740995',
        description: 'Charter deposit',
        payerMemberId: mOwner,
        participantMemberIds: [mOwner, mEditor],
        incurredOn: '2026-12-02',
      })
    ).json();
    expect(e2.shares.map((s: { amount: string }) => s.amount)).toEqual(['1', '1', '0']);
    expect(e3.amount).toBe('9007199254740995');

    // Deactivate mViewer after expense creation (US016-AC04)
    await fixture.pool.query('update trip_members set active = false where id = $1', [mViewer]);

    // Deactivated viewer gets 404 on private reads and cannot be added to NEW expenses
    principal = viewer;
    expect((await call('/balances')).status).toBe(404);
    principal = owner;
    expect(
      (
        await call('/expenses', 'POST', {
          amount: '1000',
          description: 'Rejected after leave',
          payerMemberId: mOwner,
          participantMemberIds: [mOwner, mViewer],
          incurredOn: '2026-12-02',
        })
      ).status,
    ).toBe(400);

    // Historical balances still include mViewer and sum strictly to zero
    const bal1 = await (await call('/balances')).json();
    expect(bal1.items).toHaveLength(3);
    const sum1 = bal1.items.reduce(
      (s: bigint, item: { balance: string }) => s + BigInt(item.balance),
      0n,
    );
    expect(sum1).toBe(0n);

    // Owner edits e3 and deletes e1 (US016-AC05)
    const edited = await call(`/expenses/${e3.id}`, 'PATCH', {
      amount: '60000',
      description: 'Updated deposit',
      payerMemberId: mOwner,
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

    // PostgreSQL 16 reports a foreign key violation, while 18 reports a restrict violation.
    await expect(
      fixture.pool.query('delete from trip_members where id = $1', [mViewer]),
    ).rejects.toMatchObject({
      code: expect.stringMatching(/^(23001|23503)$/),
      constraint: expect.stringMatching(
        /^(expense_shares_member_id_fkey|expenses_payer_member_id_fkey)$/,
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
