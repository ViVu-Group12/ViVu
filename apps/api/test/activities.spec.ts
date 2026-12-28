import { jest, beforeAll, afterAll, beforeEach, describe, it, expect } from '@jest/globals';
import { randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import type { ExecutionContext } from '@nestjs/common';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { ROOT } from '../src/config.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { ActivitiesService } from '../src/activities/activities.service.js';
import { MapsService } from '../src/maps/maps.service.js';
import { TripsService } from '../src/trips/trips.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('activity database regressions', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let service: ActivitiesService;
  let owner: string, editor: string, viewer: string, outsider: string;
  let trip: string, day: string, otherTrip: string, otherDay: string;
  const input = (expectedVersion = 0, extra = {}) => ({
    title: 'Morning walk',
    startAt: '2026-12-01T09:00:00+07:00',
    endAt: '2026-12-01T10:00:00+07:00',
    note: 'Along the river',
    expectedVersion,
    ...extra,
  });
  beforeAll(async () => {
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    service = new ActivitiesService(new Database(fixture.pool));
  });
  afterAll(async () => fixture?.close());
  beforeEach(async () => {
    await fixture.pool.query('truncate users cascade');
    [owner, editor, viewer, outsider] = Array.from({ length: 4 }, () => randomUUID());
    for (const id of [owner, editor, viewer, outsider])
      await fixture.pool.query('insert into users(id,email) values($1,$2)', [
        id,
        `${id}@example.com`,
      ]);
    [trip, otherTrip] = [randomUUID(), randomUUID()];
    [day, otherDay] = [randomUUID(), randomUUID()];
    for (const [tid, did] of [
      [trip, day],
      [otherTrip, otherDay],
    ]) {
      await fixture.pool.query(
        "insert into trips(id,owner_id,title,destination,start_date,end_date,timezone) values($1,$2,'Winter escape','Da Nang','2026-12-01','2026-12-01','Asia/Ho_Chi_Minh')",
        [tid, owner],
      );
      await fixture.pool.query(
        "insert into trip_days(id,trip_id,date) values($1,$2,'2026-12-01')",
        [did, tid],
      );
      await fixture.pool.query(
        "insert into trip_members(trip_id,user_id,role) values($1,$2,'OWNER')",
        [tid, owner],
      );
    }
    for (const [uid, role] of [
      [editor, 'EDITOR'],
      [viewer, 'VIEWER'],
    ])
      await fixture.pool.query('insert into trip_members(trip_id,user_id,role) values($1,$2,$3)', [
        trip,
        uid,
        role,
      ]);
  });
  describe('US005 daily activities and private itinerary', () => {
    it('rejects timezone changes that move saved activities onto another local day', async () => {
      await service.create(
        owner,
        trip,
        day,
        input(0, { startAt: '2026-12-01T00:30:00+07:00', endAt: '2026-12-01T01:30:00+07:00' }),
      );
      const trips = new TripsService(new Database(fixture.pool));
      await expect(
        trips.update(owner, trip, { timezone: 'America/New_York', expectedVersion: 0 }),
      ).rejects.toMatchObject({ status: 409 });
      expect((await service.itinerary(owner, trip)).timezone).toBe('Asia/Ho_Chi_Minh');
    });
    it('invalidates day drafts when an allowed timezone change commits', async () => {
      const created = await service.create(owner, trip, day, input());
      const trips = new TripsService(new Database(fixture.pool));
      await trips.update(owner, trip, { timezone: 'UTC', expectedVersion: 0 });
      expect((await service.itinerary(owner, trip)).days[0].itineraryVersion).toBe(2);
      await expect(service.update(owner, trip, created.id, input(1))).rejects.toMatchObject({
        response: { code: 'STALE_ITINERARY' },
      });
    });
    it('enforces DTO, role and resource checks through the HTTP endpoints', async () => {
      const db = new Database(fixture.pool);
      let principal = owner;
      const directions = jest.fn(async () => ({
        distanceMeters: 700,
        coordinates: [
          [105, 21],
          [105, 22],
        ],
      }));
      const module = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(Database)
        .useValue({
          pool: fixture.pool,
          orm: db.orm,
          transaction: db.transaction.bind(db),
          ormTransaction: db.ormTransaction.bind(db),
        })
        .overrideProvider(MapsService)
        .useValue({ directions })
        .overrideGuard(SessionGuard)
        .useValue({
          canActivate(context: ExecutionContext) {
            context.switchToHttp().getRequest().principal = { id: principal, role: 'TRAVELER' };
            return true;
          },
        })
        .compile();
      const app = module.createNestApplication({ logger: false, bodyParser: false });
      configureApp(app);
      await app.listen(0, '127.0.0.1');
      const base = await app.getUrl();
      const request = (path: string, method = 'GET', body?: unknown) =>
        fetch(base + '/api/trips/' + trip + path, {
          method,
          headers: {
            Origin: 'http://127.0.0.1:5173',
            'Content-Type': 'application/json',
            'X-Vivu-Request': '1',
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
      try {
        principal = outsider;
        expect((await request('/itinerary')).status).toBe(404);
        principal = owner;
        for (const extra of [
          { lat: 0 },
          { lng: 1 },
          { lat: null, lng: null },
          { lat: 91, lng: 0 },
          { lat: 0, lng: -181 },
          { lat: '21', lng: 105 },
          { role: 'ADMIN' },
          { startAt: '2026-12-01T09:00:00' },
          { confirmOverlap: 'yes' },
          { expectedVersion: -1 },
          { title: ' ' },
        ])
          expect((await request(`/days/${day}/activities`, 'POST', input(0, extra))).status).toBe(
            400,
          );
        const created = await request(`/days/${day}/activities`, 'POST', input());
        expect(created.status).toBe(201);
        const activity = await created.json();
        const route = `/days/${day}/routes/${activity.id}`;
        for (const query of [
          'vehicle=bus&expectedVersion=1',
          'vehicle=car',
          'vehicle=bike&expectedVersion=1&origin=0,0',
          'vehicle=car&expectedVersion=-1',
        ])
          expect((await request(route + '?' + query)).status).toBe(400);
        expect((await request(route + '?vehicle=car&expectedVersion=1')).status).toBe(404);
        expect((await request(`/activities/${activity.id}`, 'DELETE', {})).status).toBe(400);
        principal = viewer;
        expect((await request('/itinerary')).status).toBe(200);
        expect((await request(`/activities/${activity.id}`, 'PATCH', input(1))).status).toBe(403);
        expect(
          (await request(`/activities/${activity.id}`, 'DELETE', { expectedVersion: 1 })).status,
        ).toBe(403);
        principal = owner;
        expect(
          (await request(`/activities/${activity.id}`, 'DELETE', { expectedVersion: 1 })).status,
        ).toBe(204);
        const start = await request(
          `/days/${day}/activities`,
          'POST',
          input(2, { lat: 21, lng: 105 }),
        );
        expect(start.status).toBe(201);
        const startId = (await start.json()).id;
        expect(
          (
            await request(
              `/days/${day}/activities`,
              'POST',
              input(3, { lat: 22, lng: 105, confirmOverlap: true }),
            )
          ).status,
        ).toBe(201);
        const road = `/days/${day}/routes/${startId}?vehicle=bike&expectedVersion=4`;
        principal = outsider;
        expect((await request(road)).status).toBe(404);
        principal = viewer;
        expect((await request(road.replace('Version=4', 'Version=3'))).status).toBe(409);
        expect(directions).not.toHaveBeenCalled();
        const response = await request(road);
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(await response.json()).toMatchObject({ distanceMeters: 700 });
        expect(directions).toHaveBeenCalledWith(
          { lat: 21, lng: 105 },
          { lat: 22, lng: 105 },
          'bike',
        );
      } finally {
        await app.close();
      }
    });
    it('US028 routes only adjacent located stops in a current authorized day', async () => {
      const origin = { lat: 21.01, lng: 105.8 },
        destination = { lat: 21.03, lng: 105.85 };
      const a = await service.create(owner, trip, day, input(0, origin));
      await service.create(editor, trip, day, input(1, { confirmOverlap: true }));
      const b = await service.create(
        editor,
        trip,
        day,
        input(2, { ...destination, confirmOverlap: true }),
      );
      await service.update(
        editor,
        trip,
        a.id,
        input(3, { confirmOverlap: true, title: 'Renamed' }),
      );
      expect((await service.itinerary(viewer, trip)).days[0].activities[0]).toMatchObject(origin);
      const leg = (uid: string, did = day, id = a.id, v = 4) =>
        service.routeEndpoints(uid, trip, did, id, v);
      await expect(leg(viewer)).resolves.toEqual({ origin, destination });
      await expect(leg(outsider)).rejects.toMatchObject({ status: 404 });
      await expect(leg(owner, otherDay)).rejects.toMatchObject({ status: 404 });
      await expect(leg(owner, day, randomUUID())).rejects.toMatchObject({ status: 404 });
      await expect(leg(owner, day, b.id)).rejects.toMatchObject({ status: 404 });
      await expect(leg(editor, day, a.id, 3)).rejects.toMatchObject({ status: 409 });
      await service.applyOrder(owner, trip, day, {
        selectedActivityIds: [a.id, b.id],
        orderedActivityIds: [b.id, a.id],
        expectedVersion: 4,
      });
      await expect(leg(owner, day, b.id, 5)).resolves.toEqual({
        origin: destination,
        destination: origin,
      });
      await fixture.pool.query('update trip_members set active=false where user_id=$1', [viewer]);
      await expect(leg(viewer, day, b.id, 5)).rejects.toMatchObject({ status: 404 });
      await expect(
        fixture.pool.query('update activities set lng=null where id=$1', [a.id]),
      ).rejects.toMatchObject({ code: '23514' });
    });
    it('persists create/edit/delete and increments the day version atomically', async () => {
      const created = await service.create(owner, trip, day, input());
      expect(created).toMatchObject({ title: 'Morning walk', version: 0, note: 'Along the river' });
      let saved = await service.itinerary(owner, trip);
      expect(saved.days[0]).toMatchObject({ id: day, date: '2026-12-01', itineraryVersion: 1 });
      expect(saved.days[0].activities).toHaveLength(1);
      await service.update(editor, trip, created.id, input(1, { title: 'River walk', note: '' }));
      saved = await service.itinerary(viewer, trip);
      expect(saved.role).toBe('VIEWER');
      expect(saved.days[0].activities[0]).toMatchObject({
        title: 'River walk',
        note: '',
        version: 1,
      });
      await service.remove(owner, trip, created.id, 2);
      saved = await service.itinerary(owner, trip);
      expect(saved.days[0]).toMatchObject({ itineraryVersion: 3, activities: [] });
    });
    it('hides reads from outsiders and inactive members', async () => {
      await expect(service.itinerary(outsider, trip)).rejects.toMatchObject({ status: 404 });
      await fixture.pool.query('update trip_members set active=false where user_id=$1', [viewer]);
      await expect(service.itinerary(viewer, trip)).rejects.toMatchObject({ status: 404 });
    });
    it('rejects Viewer writes and foreign days without changing either trip', async () => {
      await expect(service.create(viewer, trip, day, input())).rejects.toMatchObject({
        status: 403,
      });
      await expect(service.create(owner, trip, otherDay, input())).rejects.toMatchObject({
        status: 404,
      });
      expect((await service.itinerary(owner, trip)).days[0].itineraryVersion).toBe(0);
    });
    it('rejects foreign activities for both update and delete', async () => {
      const activity = await service.create(owner, otherTrip, otherDay, input());
      await expect(service.update(owner, trip, activity.id, input(1))).rejects.toMatchObject({
        status: 404,
      });
      await expect(service.remove(owner, trip, activity.id, 1)).rejects.toMatchObject({
        status: 404,
      });
      expect((await service.itinerary(owner, otherTrip)).days[0].activities).toHaveLength(1);
    });
    it('rejects equal/inverted times, blank titles and times outside the local trip day', async () => {
      for (const extra of [
        { endAt: '2026-12-01T09:00:00+07:00' },
        { endAt: '2026-12-01T08:59:00+07:00' },
        { title: '   ' },
        { startAt: '2026-11-30T16:30:00Z' },
        { endAt: '2026-12-01T18:00:00Z' },
        { startAt: '2026-12-01T09:00:00' },
      ])
        await expect(service.create(owner, trip, day, input(0, extra))).rejects.toMatchObject({
          status: 400,
        });
      expect((await service.itinerary(owner, trip)).days[0].activities).toHaveLength(0);
    });
    it('accepts UTC timestamps which fall on the trip day in its timezone', async () => {
      await expect(
        service.create(
          owner,
          trip,
          day,
          input(0, { startAt: '2026-11-30T18:00:00Z', endAt: '2026-11-30T19:00:00Z' }),
        ),
      ).resolves.toMatchObject({ title: 'Morning walk' });
    });
    it.each(['10:00', '09:59'])(
      'rejects an edit ending at %s without changing the saved activity or day version',
      async (end) => {
        const created = await service.create(
          owner,
          trip,
          day,
          input(0, {
            startAt: '2026-12-01T10:00:00+07:00',
            endAt: '2026-12-01T11:00:00+07:00',
          }),
        );
        const before = (await service.itinerary(owner, trip)).days[0];
        await expect(
          service.update(
            owner,
            trip,
            created.id,
            input(1, {
              title: 'Rejected edit',
              startAt: '2026-12-01T10:00:00+07:00',
              endAt: `2026-12-01T${end}:00+07:00`,
            }),
          ),
        ).rejects.toMatchObject({ status: 400 });
        const saved = (await service.itinerary(owner, trip)).days[0];
        expect(saved).toEqual(before);
        expect(saved.activities).toEqual([created]);
        expect(saved.itineraryVersion).toBe(1);
      },
    );
    it('rejects inactive member edits and deletes without changing activities or day version', async () => {
      const created = await service.create(owner, trip, day, input());
      const before = (await service.itinerary(owner, trip)).days[0];
      await fixture.pool.query('update trip_members set active=false where user_id=$1', [editor]);
      await expect(
        service.update(editor, trip, created.id, input(1, { title: 'Inactive edit' })),
      ).rejects.toMatchObject({ status: 404 });
      expect((await service.itinerary(owner, trip)).days[0]).toEqual(before);
      await expect(service.remove(editor, trip, created.id, 1)).rejects.toMatchObject({
        status: 404,
      });
      const saved = (await service.itinerary(owner, trip)).days[0];
      expect(saved).toEqual(before);
      expect(saved.activities).toEqual([created]);
      expect(saved.itineraryVersion).toBe(1);
    });
    it('accepts only one concurrent write against the same day version', async () => {
      const results = await Promise.allSettled([
        service.create(owner, trip, day, input()),
        service.create(editor, trip, day, input(0, { title: 'Competing plan' })),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((r) => r.status === 'rejected')[0]).toMatchObject({
        reason: { status: 409 },
      });
      expect((await service.itinerary(owner, trip)).days[0].activities).toHaveLength(1);
    });
    it('rejects stale edits and deletes without changing the accepted activity', async () => {
      const created = await service.create(owner, trip, day, input());
      await expect(
        service.update(owner, trip, created.id, input(0, { title: 'Stale' })),
      ).rejects.toMatchObject({ status: 409 });
      await expect(service.remove(owner, trip, created.id, 0)).rejects.toMatchObject({
        status: 409,
      });
      expect((await service.itinerary(owner, trip)).days[0].activities[0].title).toBe(
        'Morning walk',
      );
    });
    it('changes times and deletes one activity without touching its day or other activities', async () => {
      const first = await service.create(owner, trip, day, input());
      const other = await service.create(
        owner,
        trip,
        day,
        input(1, {
          title: 'Afternoon coffee',
          startAt: '2026-12-01T13:00:00+07:00',
          endAt: '2026-12-01T14:00:00+07:00',
        }),
      );
      const edited = await service.update(
        editor,
        trip,
        first.id,
        input(2, {
          title: 'Early walk',
          startAt: '2026-12-01T08:00:00+07:00',
          endAt: '2026-12-01T09:00:00+07:00',
        }),
      );
      expect(edited).toMatchObject({
        title: 'Early walk',
        startAt: '2026-12-01T01:00:00.000Z',
        endAt: '2026-12-01T02:00:00.000Z',
      });
      await service.remove(owner, trip, first.id, 3);
      const saved = await service.itinerary(owner, trip);
      expect(saved.days[0]).toMatchObject({ id: day, date: '2026-12-01', itineraryVersion: 4 });
      expect(saved.days[0].activities).toEqual([other]);
    });
    it('rejects one of two concurrent edits to the same activity', async () => {
      const first = await service.create(owner, trip, day, input());
      const results = await Promise.allSettled([
        service.update(owner, trip, first.id, input(1, { title: 'Owner edit' })),
        service.update(editor, trip, first.id, input(1, { title: 'Editor edit' })),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((r) => r.status === 'rejected')[0]).toMatchObject({
        reason: { response: { code: 'STALE_ITINERARY' } },
      });
      const success = results.find((r) => r.status === 'fulfilled');
      expect((await service.itinerary(owner, trip)).days[0].activities[0]).toEqual(
        success?.status === 'fulfilled' ? success.value : undefined,
      );
    });
    it('rechecks membership when confirming an overlap', async () => {
      await service.create(owner, trip, day, input());
      const proposal = input(1, { startAt: '2026-12-01T09:30:00+07:00' });
      await expect(service.create(editor, trip, day, proposal)).rejects.toMatchObject({
        status: 409,
      });
      await fixture.pool.query('update trip_members set active=false where user_id=$1', [editor]);
      await expect(
        service.create(editor, trip, day, { ...proposal, confirmOverlap: true }),
      ).rejects.toMatchObject({ status: 404 });
      expect((await service.itinerary(owner, trip)).days[0].activities).toHaveLength(1);
    });
  });
  describe('US006 explicit overlap confirmation', () => {
    it('warns without saving, then saves only an explicitly confirmed proposal', async () => {
      await service.create(owner, trip, day, input());
      const proposal = input(1, {
        startAt: '2026-12-01T09:30:00+07:00',
        endAt: '2026-12-01T10:30:00+07:00',
      });
      await expect(service.create(owner, trip, day, proposal)).rejects.toMatchObject({
        status: 409,
        response: { code: 'OVERLAP_CONFIRMATION_REQUIRED' },
      });
      expect((await service.itinerary(owner, trip)).days[0].activities).toHaveLength(1);
      expect((await service.itinerary(owner, trip)).days[0].itineraryVersion).toBe(1);
      await service.create(owner, trip, day, { ...proposal, confirmOverlap: true });
      expect((await service.itinerary(owner, trip)).days[0].activities).toHaveLength(2);
    });
    it('does not flag adjacent times or an unchanged activity edited in place', async () => {
      const first = await service.create(owner, trip, day, input());
      await service.create(
        owner,
        trip,
        day,
        input(1, { startAt: '2026-12-01T10:00:00+07:00', endAt: '2026-12-01T11:00:00+07:00' }),
      );
      await expect(service.update(owner, trip, first.id, input(2))).resolves.toMatchObject({
        version: 1,
      });
    });
    it('detects a containing interval, and rechecks edits for overlap', async () => {
      const first = await service.create(owner, trip, day, input());
      const before = (await service.itinerary(owner, trip)).days[0];
      await expect(
        service.create(
          owner,
          trip,
          day,
          input(1, { startAt: '2026-12-01T08:30:00+07:00', endAt: '2026-12-01T10:30:00+07:00' }),
        ),
      ).rejects.toMatchObject({
        status: 409,
        response: { code: 'OVERLAP_CONFIRMATION_REQUIRED' },
      });
      const afterWarning = (await service.itinerary(owner, trip)).days[0];
      expect(afterWarning).toEqual(before);
      expect(afterWarning.activities).toEqual([first]);
      expect(afterWarning.activities).toHaveLength(1);
      expect(afterWarning.itineraryVersion).toBe(1);
      const next = await service.create(
        owner,
        trip,
        day,
        input(1, { startAt: '2026-12-01T11:00:00+07:00', endAt: '2026-12-01T12:00:00+07:00' }),
      );
      await expect(service.update(owner, trip, next.id, input(2))).rejects.toMatchObject({
        response: { code: 'OVERLAP_CONFIRMATION_REQUIRED' },
      });
      expect(
        (await service.itinerary(owner, trip)).days[0].activities.find((a) => a.id === first.id)
          ?.title,
      ).toBe('Morning walk');
    });
    it('rejects a stale confirmation after another day write commits', async () => {
      await service.create(owner, trip, day, input());
      const proposal = input(1, { startAt: '2026-12-01T09:30:00+07:00' });
      await expect(service.create(owner, trip, day, proposal)).rejects.toMatchObject({
        status: 409,
      });
      await service.create(
        editor,
        trip,
        day,
        input(1, { startAt: '2026-12-01T13:00:00+07:00', endAt: '2026-12-01T14:00:00+07:00' }),
      );
      await expect(
        service.create(owner, trip, day, { ...proposal, confirmOverlap: true }),
      ).rejects.toMatchObject({ response: { code: 'STALE_ITINERARY' } });
      expect((await service.itinerary(owner, trip)).days[0].activities).toHaveLength(2);
    });
  });
});

databaseDescribe('activity migration upgrade', () => {
  it('upgrades populated main accounts and activities while preserving applied history', async () => {
    const old = await isolatedDatabase();
    try {
      const journal = JSON.parse(
        await readFile(resolve(ROOT, 'apps/api/drizzle/meta/_journal.json'), 'utf8'),
      );
      const migrations = journal.entries as { tag: string; when: number }[];
      const activityIndex = migrations.findIndex(
        (entry) => entry.tag === '0002_daily_activity_scheduling',
      );
      expect(activityIndex).toBe(2);
      const entries = migrations.slice(0, activityIndex);
      expect(entries.map((entry) => entry.tag)).toEqual(['0000_broken_ironclad', '0001_accounts']);
      expect(migrations[activityIndex].when).toBeGreaterThan(entries.at(-1)!.when);
      await old.pool.query(
        'create schema drizzle; create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint)',
      );
      for (const entry of entries) {
        const sql = await readFile(resolve(ROOT, 'apps/api/drizzle', entry.tag + '.sql'), 'utf8');
        await old.pool.query(sql.replaceAll('--> statement-breakpoint', ''));
        await old.pool.query(
          'insert into drizzle.__drizzle_migrations(hash,created_at) values($1,$2)',
          [createHash('sha256').update(sql).digest('hex'), entry.when],
        );
      }
      const account = (
        await old.pool.query(
          "insert into users(email,display_name,password_hash,auth_method,email_verified_at) values('upgrade@example.com','Existing Traveler','unchanged-password-hash','password',now()) returning *",
        )
      ).rows[0];
      const uid = account.id;
      const session = (
        await old.pool.query(
          "insert into sessions(user_id,token_hash,expires_at) values($1,'unchanged-session',now()+interval '1 day') returning *",
          [uid],
        )
      ).rows[0];
      const appliedHistory = (
        await old.pool.query('select * from drizzle.__drizzle_migrations order by id')
      ).rows;
      const tid = (
        await old.pool.query(
          "insert into trips(owner_id,title,destination,start_date,end_date,timezone) values($1,'Keep my trip','Hue','2026-12-01','2026-12-01','UTC') returning id",
          [uid],
        )
      ).rows[0].id;
      const did = (
        await old.pool.query(
          "insert into trip_days(trip_id,date) values($1,'2026-12-01') returning id",
          [tid],
        )
      ).rows[0].id;
      const before = (
        await old.pool.query(
          "insert into activities(trip_day_id,title,start_at,end_at) values($1,'Kept activity','2026-12-01T09:00Z','2026-12-01T10:00Z') returning *",
          [did],
        )
      ).rows[0];
      await migrate(old.pool);
      await migrate(old.pool);
      expect((await old.pool.query('select * from users where id=$1', [uid])).rows[0]).toEqual(
        account,
      );
      expect(
        (await old.pool.query('select * from sessions where id=$1', [session.id])).rows[0],
      ).toEqual(session);
      expect(
        (await old.pool.query('select * from drizzle.__drizzle_migrations order by id')).rows.slice(
          0,
          appliedHistory.length,
        ),
      ).toEqual(appliedHistory);
      expect(
        (await old.pool.query('select * from activities where id=$1', [before.id])).rows[0],
      ).toEqual({ ...before, note: null, version: 0, lat: null, lng: null });
      expect(
        (await old.pool.query('select count(*)::int as n from drizzle.__drizzle_migrations'))
          .rows[0].n,
      ).toBe(journal.entries.length);
    } finally {
      await old.close();
    }
  });
});
