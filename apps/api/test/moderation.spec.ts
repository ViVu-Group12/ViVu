import { afterAll, beforeAll, beforeEach, expect, it } from '@jest/globals';
import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PoolClient } from 'pg';
import { configureApp } from '../src/app.js';
import { SessionService } from '../src/accounts/sessions.js';
import { settings } from '../src/config.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { ModerationModule } from '../src/moderation/moderation.module.js';
import {
  type ListingModerationStore,
  type ListingPageRequest,
  type ModerationTarget,
  type ModerationTargetType,
  type ReviewModerationStore,
  type ReviewPageRequest,
  type Visibility,
} from '../src/moderation/moderation.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

class FixtureStore {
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
      'select id, record_id as "recordId", version, visibility, (approved and not archived and $3::boolean) as eligible from fixture_content where kind = $1 and id = $2 for update',
      [this.type, id, approvedParent],
    );
    return rows[0] ?? null;
  }

  async apply(client: PoolClient, target: ModerationTarget, visibility: Visibility) {
    const {
      rows: [updated],
    } = await client.query<{ version: number }>(
      'update fixture_content set version = version + 1, visibility = $1 where kind = $2 and id = $3 and version = $4 returning version',
      [visibility, this.type, target.id, target.version],
    );
    return updated.version;
  }
}

class FixtureListingStore extends FixtureStore implements ListingModerationStore {
  constructor() {
    super('LISTING');
  }
  async list(client: PoolClient, { page, pageSize, status }: ListingPageRequest) {
    const { rows } = await client.query<{
      id: string;
      record_id: string;
      parent_id: string;
      version: number;
      visibility: Visibility;
      status: 'ARCHIVED' | 'APPROVED' | 'PENDING';
      total: number;
    }>(
      `
      with listings as (
        select *, case when archived then 'ARCHIVED' when approved then 'APPROVED' else 'PENDING' end as status
        from fixture_content where kind = 'LISTING'
      )
      select *, count(*) over ()::int as total from listings where $1::text is null or status = $1
      order by id limit $2 offset $3
    `,
      [status ?? null, pageSize, (page - 1) * pageSize],
    );
    const total =
      rows[0]?.total ??
      (
        await client.query<{ total: number }>(
          `select count(*)::int as total from fixture_content
       where kind = 'LISTING'
         and ($1::text is null or (case when archived then 'ARCHIVED' when approved then 'APPROVED' else 'PENDING' end) = $1)`,
          [status ?? null],
        )
      ).rows[0].total;
    return {
      items: rows.map((row) => ({
        id: row.id,
        version: row.version,
        visibility: row.visibility,
        status: row.status,
        providerProfileId: row.parent_id,
        providerProfileStatus:
          row.parent_id === 'approved' ? ('APPROVED' as const) : ('PENDING' as const),
        discoveryRecordId: row.record_id,
        name: row.id,
        kind: 'HOTEL' as const,
        region: 'Da Nang',
        address: 'Da Nang',
        description: row.id,
        websiteUrl: null,
        phone: null,
        lastDecisionReason: null,
        updatedAt: '2026-12-12T00:00:00.000Z',
      })),
      total,
    };
  }
}

class FixtureReviewStore extends FixtureStore implements ReviewModerationStore {
  constructor() {
    super('REVIEW');
  }
  async list(client: PoolClient, { page, pageSize, status }: ReviewPageRequest) {
    const { rows } = await client.query<{
      id: string;
      recordId: string;
      version: number;
      visibility: Visibility;
      rating: number;
      content: string;
      private_reference: string;
      total: number;
    }>(
      `
      select id, record_id as "recordId", version, visibility, rating, id as content,
             private_reference, count(*) over ()::int as total
        from fixture_content
       where kind = 'REVIEW' and approved and not archived and ($1::text is null or visibility = $1)
       order by id limit $2 offset $3
    `,
      [status ?? null, pageSize, (page - 1) * pageSize],
    );
    const total =
      rows[0]?.total ??
      (
        await client.query<{ total: number }>(
          `select count(*)::int as total from fixture_content
       where kind = 'REVIEW' and approved and not archived and ($1::text is null or visibility = $1)`,
          [status ?? null],
        )
      ).rows[0].total;
    return { items: rows, total };
  }
}

const adminId = 'c07af773-acef-451a-b5c5-c9f85fe2ad0d';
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
    await migrate(fixture.pool);
    await fixture.pool.query(`
      insert into users(id,email,display_name,role) values ('${adminId}','moderator@example.com','Moderator','ADMIN');
      create table fixture_profiles (
        id text primary key, approved boolean not null
      );
      create table fixture_content (
        kind text not null, id text not null, record_id text not null,
        parent_id text references fixture_profiles, version integer not null default 1,
        visibility text not null default 'VISIBLE', approved boolean not null default true,
        archived boolean not null default false, rating integer, private_reference text,
        primary key (kind, id)
      );
      alter table decision_audit add constraint fixture_audit_failure check (reason <> 'test audit failure');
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
          if (token === adminToken) return { id: adminId, role: 'ADMIN' };
          if (token === travelerToken) return { id: 'traveler', role: 'TRAVELER' };
          throw new UnauthorizedException();
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    url = (await app.getUrl()) + '/api/admin/';
  });

  beforeEach(async () => {
    await fixture.pool.query(`
      truncate decision_audit, review_set_versions, fixture_content, fixture_profiles;
      insert into fixture_profiles values ('approved', true), ('pending', false);
      insert into review_set_versions (record_id) values ('record'), ('listing-record');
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

  function list(path: string, token: string | null = adminToken) {
    return fetch(url + path, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  }

  const hide = { expectedVersion: 1, action: 'HIDE', reason: 'Duplicate content' };
  const restore = { expectedVersion: 2, action: 'RESTORE', reason: 'Confirmed as distinct' };

  async function ratings() {
    const { rows } = await fixture.pool.query(
      "select count(*)::int as count, avg(rating)::float as average from fixture_content where kind = 'REVIEW' and approved and not archived and visibility = 'VISIBLE'",
    );
    return rows[0];
  }

  it('protects both queues and rejects invalid filters and pagination', async () => {
    for (const path of ['services', 'reviews']) {
      expect((await list(path, null)).status).toBe(401);
      expect((await list(path, travelerToken)).status).toBe(403);
    }
    expect((await list('services?status=HIDDEN')).status).toBe(400);
    expect((await list('services?page=1&pageSize=101')).status).toBe(400);
    expect((await list('reviews?page=0')).status).toBe(400);
    expect((await list('reviews?extra=value')).status).toBe(400);
  });

  it('returns stable, filtered pages and exposes only the fields in the queue contracts', async () => {
    const listingPage = await list('services?status=APPROVED&page=2&pageSize=1');
    expect(listingPage.status).toBe(200);
    expect(await listingPage.json()).toMatchObject({
      page: 2,
      total: 2,
      items: [{ id: 'pending-parent', version: 1, status: 'APPROVED', visibility: 'VISIBLE' }],
    });
    expect(await (await list('services?status=APPROVED&page=3&pageSize=1')).json()).toEqual({
      page: 3,
      total: 2,
      items: [],
    });
    expect((await act('reviews/five', hide)).status).toBe(200);
    const reviewPage = await list('reviews?status=HIDDEN');
    expect(reviewPage.status).toBe(200);
    expect(await reviewPage.json()).toEqual({
      page: 1,
      total: 1,
      items: [
        {
          id: 'five',
          recordId: 'record',
          rating: 5,
          content: 'five',
          version: 2,
          visibility: 'HIDDEN',
        },
      ],
    });
  });

  it.each(['services/listing', 'reviews/five'])(
    'limits %s decisions to 1000 Unicode characters without partial writes',
    async (path) => {
      const reason = '\u{1F4DD}'.repeat(1000);
      expect((await act(path, { ...hide, reason: reason + 'x' })).status).toBe(400);
      expect((await fixture.pool.query('select id from decision_audit')).rowCount).toBe(0);
      expect((await act(path, { ...hide, reason })).status).toBe(200);
      expect((await act(path, { ...restore, reason: reason + 'x' })).status).toBe(400);
      expect((await fixture.pool.query('select reason from decision_audit')).rows).toEqual([
        { reason },
      ]);
      expect((await act(path, { ...restore, reason })).status).toBe(200);
    },
  );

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
    expect((await fixture.pool.query('select * from decision_audit')).rowCount).toBe(0);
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
        actorUserId: adminId,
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
    } = await fixture.pool.query('select * from decision_audit where id = $1', [decision.audit.id]);
    expect(audit).toMatchObject({
      actor_user_id: adminId,
      target_type: 'REVIEW',
      target_id: 'five',
      target_version: 1,
      action: 'HIDE',
      reason: 'Duplicate content',
      previous_state: 'VISIBLE',
      resulting_state: 'HIDDEN',
      decided_at: new Date(decision.audit.decidedAt),
    });
    expect(await ratings()).toEqual({ count: 1, average: 4 });
    const {
      rows: [input],
    } = await fixture.pool.query(
      `select v.version::text as version, array_agg(c.id order by c.id) as ids
         from review_set_versions v join fixture_content c on c.record_id = v.record_id
        where v.record_id = 'record' and c.kind = 'REVIEW' and c.approved and not c.archived
          and c.visibility = 'VISIBLE'
        group by v.version`,
    );
    expect(input).toEqual({ version: '2', ids: ['four'] });
    expect((await act('reviews/four', hide)).status).toBe(200);
    expect(await ratings()).toEqual({ count: 0, average: null });
    expect((await act('reviews/five', restore)).status).toBe(200);
    expect(await ratings()).toEqual({ count: 1, average: 5 });
    const { rows } = await fixture.pool.query(
      "select version::text from review_set_versions where record_id = 'record'",
    );
    expect(rows[0].version).toBe('4');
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
    expect((await fixture.pool.query('select * from decision_audit')).rowCount).toBe(1);
    expect(await ratings()).toEqual({ count: 1, average: 4 });
  });

  it.each(['audit', 'invalidation'])(
    'rolls back review visibility, version and audit on %s failure',
    async (failure) => {
      const invalidationFails = failure === 'invalidation';
      if (invalidationFails)
        await fixture.pool.query(
          "alter table review_set_versions add constraint fixture_version_failure check (record_id <> 'record' or version = 1)",
        );
      try {
        const reason = failure === 'audit' ? 'test audit failure' : hide.reason;
        expect((await act('reviews/five', { ...hide, reason })).status).toBe(500);
        const { rows } = await fixture.pool.query(
          "select visibility, c.version, r.version::text as record_version from fixture_content c join review_set_versions r on c.record_id = r.record_id where c.id = 'five'",
        );
        expect(rows[0]).toEqual({ visibility: 'VISIBLE', version: 1, record_version: '1' });
        expect((await fixture.pool.query('select * from decision_audit')).rowCount).toBe(0);
        expect(await ratings()).toEqual({ count: 2, average: 4.5 });
      } finally {
        if (invalidationFails)
          await fixture.pool.query(
            'alter table review_set_versions drop constraint fixture_version_failure',
          );
      }
    },
  );
});
