import { afterAll, beforeAll, beforeEach, expect, it } from '@jest/globals';
import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PoolClient } from 'pg';
import { configureApp } from '../src/app.js';
import { SessionService } from '../src/accounts/sessions.js';
import { settings } from '../src/config.js';
import { Database } from '../src/database.js';
import { ModerationModule } from '../src/moderation/moderation.module.js';
import {
  type ModerationStore,
  type ModerationTarget,
  type ModerationTargetType,
  type Visibility,
} from '../src/moderation/moderation.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

class FixtureStore implements ModerationStore {
  constructor(private readonly type: ModerationTargetType) {}

  async lock(client: PoolClient, id: string) {
    let approvedParent = true;
    if (this.type === 'LISTING') {
      const parent = await client.query<{ approved: boolean }>(
        'select p.approved from fixture_profiles p join fixture_content c on p.id = c.parent_id where c.kind = $1 and c.id = $2 for update of p',
        [this.type, id],
      );
      approvedParent = parent.rows[0]?.approved === true;
    }
    const { rows } = await client.query<ModerationTarget>(
      'select id, version, visibility, (approved and not archived and $3::boolean) as eligible from fixture_content where kind = $1 and id = $2 for update',
      [this.type, id, approvedParent],
    );
    return rows[0] ?? null;
  }

  async apply(client: PoolClient, target: ModerationTarget, visibility: Visibility) {
    const {
      rows: [updated],
    } = await client.query<{ version: number; record_id: string }>(
      'update fixture_content set version = version + 1, visibility = $1 where kind = $2 and id = $3 and version = $4 returning version, record_id',
      [visibility, this.type, target.id, target.version],
    );
    await client.query('update fixture_records set version = version + 1 where id = $1', [
      updated.record_id,
    ]);
    return updated.version;
  }

  async recordAudit(client: PoolClient, entry: Parameters<ModerationStore['recordAudit']>[1]) {
    const {
      rows: [audit],
    } = await client.query<{ id: string; decided_at: Date }>(
      `insert into fixture_audit
        (actor_id, target_kind, target_id, target_version, action, reason, previous_state, resulting_state)
        values ($1, $2, $3, $4, $5, $6, $7, $8) returning id, decided_at`,
      [
        entry.actorUserId,
        entry.targetType,
        entry.targetId,
        entry.targetVersion,
        entry.action,
        entry.reason,
        entry.previousState,
        entry.resultingState,
      ],
    );
    return { id: audit.id, decidedAt: audit.decided_at.toISOString(), privateReference: 'private' };
  }
}

class FixtureListingStore extends FixtureStore {
  constructor() {
    super('LISTING');
  }
}

class FixtureReviewStore extends FixtureStore {
  constructor() {
    super('REVIEW');
  }
}

const adminToken = 'A'.repeat(43);
const travelerToken = 'B'.repeat(43);

databaseDescribe('US026 and US027 PostgreSQL moderation orchestration', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let url: string;
  const originalSecret = process.env.AUTH_SECRET;
  const origin = () => settings().origin;

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'Fixture moderation secret isolated from development';
    fixture = await isolatedDatabase();
    await fixture.pool.query(`
      create table fixture_profiles (
        id text primary key, approved boolean not null
      );
      create table fixture_records (
        id text primary key, version integer not null default 1,
        allow_invalidation boolean not null default true,
        check (allow_invalidation or version = 1)
      );
      create table fixture_content (
        kind text not null, id text not null, record_id text not null references fixture_records,
        parent_id text references fixture_profiles, version integer not null default 1,
        visibility text not null default 'VISIBLE', approved boolean not null default true,
        archived boolean not null default false, rating integer, private_reference text,
        primary key (kind, id)
      );
      create table fixture_audit (
        id uuid default gen_random_uuid() primary key, actor_id text not null,
        target_kind text not null, target_id text not null, target_version integer not null,
        action text not null, previous_state text not null, resulting_state text not null,
        reason text not null check (reason <> 'test audit failure'),
        decided_at timestamptz not null default now()
      );
    `);
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({
      imports: [
        ModerationModule.register({ listing: FixtureListingStore, review: FixtureReviewStore }),
      ],
    })
      .overrideProvider(Database)
      .useValue({ transaction: db.transaction.bind(db) })
      .overrideProvider(SessionService)
      .useValue({
        async current(token: string | undefined) {
          if (token === adminToken) return { id: 'admin', role: 'ADMIN' };
          if (token === travelerToken) return { id: 'traveler', role: 'TRAVELER' };
          throw new UnauthorizedException();
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    url = (await app.getUrl()) + '/api/v1/admin/';
  });

  beforeEach(async () => {
    await fixture.pool.query(`
      truncate fixture_audit, fixture_content, fixture_records, fixture_profiles;
      insert into fixture_profiles values ('approved', true), ('pending', false);
      insert into fixture_records (id) values ('record'), ('listing-record');
      insert into fixture_content (kind, id, record_id, rating, private_reference)
        values ('REVIEW','four','record',4,'private-four'), ('REVIEW','five','record',5,'private-five');
      insert into fixture_content (kind, id, record_id, parent_id, approved, archived)
        values ('LISTING','listing','listing-record','approved',true,false),
          ('LISTING','draft','listing-record','approved',false,false),
          ('LISTING','pending-parent','listing-record','pending',true,false),
          ('LISTING','archived','listing-record','approved',true,true);
    `);
  });

  afterAll(async () => {
    await app?.close();
    await fixture?.close();
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
  });

  function act(
    path: string,
    body: object,
    token: string | null = adminToken,
    browserOrigin?: string,
  ) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (!token || browserOrigin) {
      headers.Origin = browserOrigin ?? origin();
      headers['X-ViVu-Request'] = '1';
      headers.cookie = 'fixture=browser';
    }
    return fetch(url + path + '/moderation', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  }

  const hide = { expectedVersion: 1, action: 'HIDE', reason: 'Duplicate content' };
  const restore = { expectedVersion: 2, action: 'RESTORE', reason: 'Confirmed as distinct' };

  async function ratings() {
    const { rows } = await fixture.pool.query(
      "select count(*)::int as count, avg(rating)::float as average from fixture_content where kind = 'REVIEW' and approved and not archived and visibility = 'VISIBLE'",
    );
    return rows[0];
  }

  it('requires a live Admin, enforces CSRF, validates DTOs and does not audit denied requests', async () => {
    expect((await act('reviews/five', hide, null)).status).toBe(401);
    expect((await act('reviews/five', hide, travelerToken)).status).toBe(403);
    expect((await act('reviews/five', hide, adminToken, 'https://untrusted.example')).status).toBe(
      403,
    );
    expect((await act('reviews/five', { ...hide, reason: '  ' })).status).toBe(400);
    expect((await act('reviews/five', { ...hide, expectedVersion: 1.5 })).status).toBe(400);
    expect((await act('reviews/five', { ...hide, actorUserId: 'forged' })).status).toBe(400);
    expect((await act('reviews/missing', hide)).status).toBe(404);
    expect((await fixture.pool.query('select * from fixture_audit')).rowCount).toBe(0);
  });

  it('hides and restores eligible reviews, updates aggregates and advances the review-set version', async () => {
    expect(await ratings()).toEqual({ count: 2, average: 4.5 });
    const hidden = await act('reviews/five', { ...hide, reason: '  Duplicate content  ' });
    expect(hidden.status).toBe(200);
    const decision = await hidden.json();
    expect(decision).toMatchObject({
      targetId: 'five',
      version: 2,
      audit: {
        actorUserId: 'admin',
        targetType: 'REVIEW',
        targetVersion: 1,
        action: 'HIDE',
        reason: 'Duplicate content',
        previousState: 'VISIBLE',
        resultingState: 'HIDDEN',
      },
    });
    expect(JSON.stringify(decision)).not.toContain('private');
    const {
      rows: [audit],
    } = await fixture.pool.query('select * from fixture_audit where id = $1', [decision.audit.id]);
    expect(audit).toMatchObject({
      actor_id: 'admin',
      target_kind: 'REVIEW',
      target_id: 'five',
      target_version: 1,
      action: 'HIDE',
      reason: 'Duplicate content',
      previous_state: 'VISIBLE',
      resulting_state: 'HIDDEN',
      decided_at: new Date(decision.audit.decidedAt),
    });
    expect(await ratings()).toEqual({ count: 1, average: 4 });
    expect((await act('reviews/four', hide)).status).toBe(200);
    expect(await ratings()).toEqual({ count: 0, average: null });
    expect((await act('reviews/five', restore)).status).toBe(200);
    expect(await ratings()).toEqual({ count: 1, average: 5 });
    const { rows } = await fixture.pool.query(
      "select version from fixture_records where id = 'record'",
    );
    expect(rows[0].version).toBe(4);
  });

  it('rejects restore if the listing, parent approval or review eligibility changed', async () => {
    expect((await act('services/listing', hide)).status).toBe(200);
    expect((await act('services/listing', restore)).status).toBe(200);
    expect((await act('services/listing', { ...hide, expectedVersion: 3 })).status).toBe(200);
    await fixture.pool.query("update fixture_profiles set approved = false where id = 'approved'");
    expect((await act('services/listing', { ...restore, expectedVersion: 4 })).status).toBe(409);
    for (const id of ['draft', 'pending-parent', 'archived']) {
      expect((await act('services/' + id, hide)).status).toBe(409);
    }
    expect((await act('reviews/five', hide)).status).toBe(200);
    await fixture.pool.query("update fixture_content set approved = false where id = 'five'");
    expect((await act('reviews/five', restore)).status).toBe(409);
  });

  it('commits only one of two concurrent decisions against the same version', async () => {
    const responses = await Promise.all([act('reviews/five', hide), act('reviews/five', hide)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await fixture.pool.query('select * from fixture_audit')).rowCount).toBe(1);
    expect(await ratings()).toEqual({ count: 1, average: 4 });
  });

  it.each(['audit', 'invalidation'])(
    'rolls back review visibility, version and audit on %s failure',
    async (failure) => {
      if (failure === 'invalidation') {
        await fixture.pool.query(
          "update fixture_records set allow_invalidation = false where id = 'record'",
        );
      }
      const reason = failure === 'audit' ? 'test audit failure' : hide.reason;
      expect((await act('reviews/five', { ...hide, reason })).status).toBe(500);
      const { rows } = await fixture.pool.query(
        "select visibility, c.version, r.version as record_version from fixture_content c join fixture_records r on c.record_id = r.id where c.id = 'five'",
      );
      expect(rows[0]).toEqual({ visibility: 'VISIBLE', version: 1, record_version: 1 });
      expect((await fixture.pool.query('select * from fixture_audit')).rowCount).toBe(0);
      expect(await ratings()).toEqual({ count: 2, average: 4.5 });
    },
  );
});
