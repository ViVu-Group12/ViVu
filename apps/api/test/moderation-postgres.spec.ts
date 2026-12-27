import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomBytes, randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { digest } from '../src/accounts/repository.js';
import { Database } from '../src/database.js';
import { PgListingStore, PgReviewStore } from '../src/moderation/pg-moderation.stores.js';
import { ModerationPersistence } from '../src/moderation/moderation.persistence.js';
import { migrate } from '../src/migrations.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('Production moderation routes with the #55 and #59 storage contracts', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  const originalSecret = process.env.AUTH_SECRET;
  const admin = randomUUID(),
    profile = randomUUID(),
    listing = randomUUID(),
    place = randomUUID(),
    review = randomUUID();
  const token = randomBytes(32).toString('base64url');
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const get = (path: string) => fetch(base + path, { headers });
  const decide = (path: string, action = 'HIDE', expectedVersion = 1) =>
    fetch(base + '/admin/' + path + '/moderation', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action, expectedVersion, reason: 'Content review' }),
    });
  beforeAll(async () => {
    process.env.AUTH_SECRET = 'moderation-test-only-secret-32-characters';
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({ pool: fixture.pool, transaction: db.transaction.bind(db) })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = (await app.getUrl()) + '/api';
    await fixture.pool.query(
      `insert into users(id,email,display_name,role,auth_method,password_hash,email_verified_at)
     values($1,'admin@example.com','Administrator','ADMIN','password','hash',now())`,
      [admin],
    );
    await fixture.pool.query(
      "insert into sessions(user_id,token_hash,expires_at) values($1,$2,now()+interval '1 day')",
      [admin, digest(token)],
    );
    // Upstream tables only. Sessions, catalog, audit and review-set versions use real migrations.
    await fixture.pool.query(`
     create table provider_profiles(id uuid primary key,status text);
     create table service_listings(id uuid primary key,provider_profile_id uuid references provider_profiles,
       discovery_record_id uuid references discovery_records,status text,visibility text default 'VISIBLE',
       version int default 1,name text default 'Hotel',kind text default 'HOTEL',region text default 'Hanoi',
       address text default 'Test',description text default 'Hotel',website_url text,phone text,
       last_decision_reason text,updated_at timestamptz default now(),menu_items jsonb,
       indicative_nightly_price_vnd integer,photo_urls text[]);
     create table reviews(id uuid primary key,discovery_record_id text,rating integer,content text,
       submitted_at timestamptz default now(),evidence_version integer default 1,publication_state text,
       author_user_id uuid,private_reference text default 'private');
   `);
  }, 30000);
  afterAll(async () => {
    await app?.close();
    await fixture?.close();
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
  });
  beforeEach(async () => {
    await fixture.pool
      .query(`truncate decision_audit,review_set_versions,service_listings,provider_profiles,discovery_records,reviews;
      update users set role='ADMIN'`);
    await fixture.pool.query(
      `insert into discovery_records(id,provider_id,name,kind,region,address,lat,lng,categories,source_url,fetched_at,search_text)
     values($1,$2,'Hotel','HOTEL','Hanoi','Test',21,105,'{}','https://example.com/test',now(),'hotel')`,
      [place, 'provider:' + listing],
    );
    await fixture.pool.query("insert into provider_profiles values($1,'APPROVED')", [profile]);
    await fixture.pool.query(
      `insert into service_listings(id,provider_profile_id,discovery_record_id,status,photo_urls)
     values($1,$2,$3,'APPROVED',array['https://example.com/a','http://example.com/b','https://localhost/x'])`,
      [listing, profile, place],
    );
    await fixture.pool.query(
      `insert into reviews(id,discovery_record_id,rating,content,publication_state)
     values($1,$2,5,'Excellent','PUBLISHED'),(gen_random_uuid(),$2,4,'Good','PUBLISHED'),
     (gen_random_uuid(),$2,1,'Pending','SUBMITTED')`,
      [review, place],
    );
  });

  it('reads and writes only public moderation data with a restricted search path', async () => {
    const client = await fixture.pool.connect();
    try {
      await client.query('begin');
      await client.query('set local search_path=pg_catalog');
      const listings = new PgListingStore(),
        reviews = new PgReviewStore();
      const page = { page: 1, pageSize: 10 };
      expect((await listings.list(client, page)).total).toBe(1);
      expect((await reviews.list(client, page)).total).toBe(2);
      const target = await reviews.lock(client, review);
      expect(await reviews.apply(client, target!, 'HIDDEN')).toBe(2);
      const persistence = new ModerationPersistence();
      await persistence.advanceReviewSet(client, place);
      await persistence.recordAudit(client, {
        actorUserId: admin,
        targetId: review,
        targetType: 'REVIEW',
        action: 'HIDE',
        reason: 'Test',
        targetVersion: 1,
        previousState: 'VISIBLE',
        resultingState: 'HIDDEN',
      });
      expect((await reviews.list(client, { ...page, status: 'HIDDEN' })).total).toBe(1);
      const service = await listings.lock(client, listing);
      expect(await listings.apply(client, service!, 'HIDDEN')).toBe(2);
      expect((await listings.list(client, { ...page, visibility: 'HIDDEN' })).total).toBe(1);
    } finally {
      await client.query('rollback');
      client.release();
    }
  });

  it('uses current roles and fails closed when an upstream store is missing', async () => {
    expect((await fetch(base + '/admin/reviews')).status).toBe(401);
    expect((await get('/v1/admin/reviews')).status).toBe(404);
    await fixture.pool.query("update users set role='TRAVELER'");
    expect((await get('/admin/services')).status).toBe(403);
    expect((await decide('reviews/' + review)).status).toBe(403);
    await fixture.pool.query(
      "update users set role='ADMIN'; alter table reviews rename to missing_reviews",
    );
    try {
      expect((await get('/admin/reviews')).status).toBe(503);
      expect((await decide('reviews/' + review)).status).toBe(503);
      expect((await get('/admin/services')).status).toBe(200);
    } finally {
      await fixture.pool.query('alter table missing_reviews rename to reviews');
    }
  });
  it('preserves an approval audit and hides provider-only catalog details until a valid restore', async () => {
    await fixture.pool.query(
      `insert into decision_audit(actor_user_id,target_type,target_id,target_version,action,previous_state,resulting_state)
      values($1,'LISTING',$2,1,'APPROVE','PENDING','APPROVED')`,
      [admin, listing],
    );
    await fixture.pool.query('update service_listings set version=2');
    const path = 'services/' + listing;
    expect((await get('/v1/discovery/' + place)).status).toBe(200);
    const result = await decide(path, 'HIDE', 2);
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ version: 3, audit: { targetVersion: 2 } });
    expect((await get('/v1/discovery/' + place)).status).toBe(404);
    await fixture.pool.query("update provider_profiles set status='PENDING'");
    const queue = await (await get('/admin/services?status=APPROVED&visibility=HIDDEN')).json();
    expect(queue).toMatchObject({
      total: 1,
      items: [
        { providerProfileStatus: 'PENDING', version: 3, photoUrls: ['https://example.com/a'] },
      ],
    });
    expect((await decide(path, 'RESTORE', 3)).status).toBe(409);
    await fixture.pool.query("update provider_profiles set status='APPROVED'");
    expect((await decide(path, 'RESTORE', 3)).status).toBe(200);
    expect((await get('/v1/discovery/' + place)).status).toBe(200);
    await expect(
      fixture.pool.query('delete from users where id=$1', [admin]),
    ).rejects.toMatchObject({
      constraint: 'decision_audit_actor_user_id_users_id_fk',
    });
  });
  it('does not unpublish an independent source when the provider overlay is hidden', async () => {
    await fixture.pool.query("update discovery_records set provider_id='curated:original'");
    expect((await decide('services/' + listing)).status).toBe(200);
    expect((await get('/v1/discovery/' + place)).status).toBe(200);
    expect(await (await get('/admin/services?visibility=VISIBLE')).json()).toEqual({
      items: [],
      page: 1,
      total: 0,
    });
  });
  it('limits restore to an audited hide of the current review and rejects concurrent decisions', async () => {
    const path = 'reviews/' + review;
    const results = await Promise.all([decide(path), decide(path)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const hidden = await (await get('/admin/reviews?status=HIDDEN')).json();
    expect(hidden).toEqual({
      total: 1,
      page: 1,
      items: [
        {
          id: review,
          recordId: place,
          rating: 5,
          content: 'Excellent',
          visibility: 'HIDDEN',
          version: 2,
        },
      ],
    });
    expect(
      (
        await fixture.pool.query(
          "select count(*)::int as count,avg(rating)::float as mean from reviews where publication_state='PUBLISHED'",
        )
      ).rows[0],
    ).toEqual({ count: 1, mean: 4 });
    expect((await decide(path, 'RESTORE', 2)).status).toBe(200);
    expect(
      (
        await fixture.pool.query('select version from review_set_versions where record_id=$1', [
          place,
        ])
      ).rows[0].version,
    ).toBe('2');
    for (const state of ['REJECTED', 'SUBMITTED', 'REMOVED', 'HIDDEN']) {
      await fixture.pool.query('update reviews set publication_state=$1 where id=$2', [
        state,
        review,
      ]);
      expect((await decide(path, 'RESTORE', 3)).status).toBe(409);
    }
  });
  it('rolls back catalog, listing and version when an audit key already exists', async () => {
    await fixture.pool.query(
      `insert into decision_audit(actor_user_id,target_type,target_id,target_version,action,previous_state,resulting_state)
      values($1,'LISTING',$2,1,'APPROVE','PENDING','APPROVED')`,
      [admin, listing],
    );
    expect((await decide('services/' + listing)).status).toBe(409);
    expect(
      (await fixture.pool.query('select version, visibility from service_listings')).rows[0],
    ).toEqual({ version: 1, visibility: 'VISIBLE' });
    expect((await get('/v1/discovery/' + place)).status).toBe(200);
    expect((await fixture.pool.query('select * from review_set_versions')).rowCount).toBe(0);
  });
});
