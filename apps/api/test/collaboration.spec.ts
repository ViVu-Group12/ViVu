import { afterAll, beforeAll, beforeEach, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHmac, randomBytes } from 'node:crypto';
import { SessionService } from '../src/accounts/sessions.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { settings } from '../src/config.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { TripsService } from '../src/trips/trips.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('US013/US014 signed-in trip collaboration', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>, app: INestApplication, base: string;
  let owner: string,
    ownerId: string,
    guest: string,
    other: string,
    admin: string,
    trip: string,
    second: string,
    guestId: string;
  const previous = process.env.AUTH_SECRET;
  beforeAll(async () => {
    process.env.AUTH_SECRET ??= randomBytes(32).toString('hex');
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({
        pool: db.pool,
        orm: db.orm,
        transaction: db.transaction.bind(db),
        ormTransaction: db.ormTransaction.bind(db),
      })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = (await app.getUrl()) + '/api';
  });
  afterAll(async () => {
    await app?.close();
    await fixture?.close();
    if (previous === undefined) delete process.env.AUTH_SECRET;
  });
  beforeEach(async () => {
    await fixture.pool.query('truncate users cascade');
    async function account(name: string) {
      const {
        rows: [user],
      } = await fixture.pool.query(
        "insert into users(email,display_name,email_verified_at,auth_method,password_hash,role) values($1,$2,now(),'password','fixture',$3) returning id",
        [
          name + '@example.com',
          name[0].toUpperCase() + name.slice(1) + ' User',
          name === 'admin' ? 'ADMIN' : 'TRAVELER',
        ],
      );
      return { id: user.id, token: (await app.get(SessionService).create(user.id, false)).token };
    }
    const a = await account('owner'),
      b = await account('guest');
    owner = a.token;
    ownerId = a.id;
    guest = b.token;
    guestId = b.id;
    other = (await account('other')).token;
    admin = (await account('admin')).token;
    const create = () =>
      app.get(TripsService).create(a.id, {
        title: 'Hue',
        destination: 'Hue',
        startDate: '2026-12-01',
        endDate: '2026-12-01',
        timezone: 'UTC',
      });
    trip = (await create()).id;
    second = (await create()).id;
  });
  const request = (sid: string, path: string, method = 'GET', body?: unknown) =>
    fetch(base + path, {
      method,
      headers: {
        ...(sid ? { Cookie: 'vivu.sid=' + sid } : {}),
        Origin: settings().origin,
        'X-Vivu-Request': '1',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const invitations = () => '/v1/trips/' + trip + '/invitations';
  const membersPath = () => '/v1/trips/' + trip + '/members';
  const memberPath = (id: string) => '/v1/trips/' + trip + '/members/' + id;
  const accept = (code: string, sid = guest) =>
    request(sid, '/v1/invitations/accept', 'POST', { code });
  async function invite(role = 'VIEWER', email = 'Guest@Example.com') {
    const response = await request(owner, invitations(), 'POST', { email, role });
    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.code).toMatch(/^(?=.*[A-Z])(?=.*[0-9])[A-Z0-9]{6}$/);
    expect(data).not.toHaveProperty('invitationUrl');
    expect(data).not.toHaveProperty('code_hash');
    return data;
  }

  it('rejects malformed codes and throttles guesses per account across requests', async () => {
    for (const bad of ['ABC1234', 'AB123', '123456', 'ABCDEF', 'A1B2!3'])
      expect((await accept(bad)).status).toBe(400);
    // At most two fixed one-minute windows can overlap this short test.
    let response = await accept('ABC123');
    for (let i = 1; i <= 20 && response.status === 404; i++) response = await accept('ABC123');
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect((await accept('ABC123', other)).status).toBe(404);
  });

  it('binds a seven-day code to the verified email and consumes it once under contention', async () => {
    const invitation = await invite('EDITOR');
    expect(invitation).toMatchObject({ email: 'guest@example.com', tripId: trip, role: 'EDITOR' });
    expect(Math.abs(Date.parse(invitation.expiresAt) - Date.now() - 604800000)).toBeLessThan(10000);
    const stored = await fixture.pool.query('select code_hash from trip_invitations where id=$1', [
      invitation.id,
    ]);
    expect(stored.rows).toEqual([
      {
        code_hash: createHmac('sha256', settings().secret)
          .update('trip-invitation:guest@example.com:' + invitation.code)
          .digest('hex'),
      },
    ]);
    expect((await accept(invitation.code, other)).status).toBe(404);
    expect((await accept(invitation.code, '')).status).toBe(401);
    const responses = await Promise.all([accept(invitation.code), accept(invitation.code)]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 404]);
    const member = await responses.find((r) => r.ok)!.json();
    expect(member).toEqual({
      id: expect.any(String),
      tripId: trip,
      userId: guestId,
      role: 'EDITOR',
      status: 'ACTIVE',
    });
    expect((await accept(invitation.code)).status).toBe(404);
    // US013-AC04: repeated invite for active member preserves role and does not duplicate
    const repeat = await invite();
    expect(await (await accept(repeat.code.toLowerCase())).json()).toEqual(member);
    expect((await accept(repeat.code)).status).toBe(404);
    // US013-AC04: owner self-invite preserves OWNER role and does not duplicate
    const selfInvite = await invite('VIEWER', 'owner@example.com');
    const selfAccepted = await (await accept(selfInvite.code, owner)).json();
    expect(selfAccepted).toMatchObject({
      tripId: trip,
      userId: ownerId,
      role: 'OWNER',
      status: 'ACTIVE',
    });
    const memberCount = await fixture.pool.query(
      'select count(*)::int as n from trip_members where trip_id=$1',
      [trip],
    );
    expect(memberCount.rows[0].n).toBe(2);
  });

  it('rejects unknown, expired, revoked and unverified invitations without mutation', async () => {
    expect((await accept('X12345')).status).toBe(404);

    // Unverified account cannot accept even if a matching invitation exists
    const {
      rows: [unverified],
    } = await fixture.pool.query(
      "insert into users(email,display_name,email_verified_at,auth_method,password_hash,role) values('unverified@example.com','Unverified User',null,'password','fixture','TRAVELER') returning id",
    );
    const unverifiedInvite = await invite('VIEWER', 'unverified@example.com');
    const fakeSession = randomBytes(32).toString('base64url');
    await fixture.pool
      .query(
        "insert into sessions(user_id,token_hash,expires_at) values($1,encode(digest($2,'sha256'),'hex'),now()+interval '1 day')",
        [unverified.id, fakeSession],
      )
      .catch(() => undefined);
    // Without a verified session, SessionGuard returns 401 and does not consume the invite
    expect((await accept(unverifiedInvite.code, fakeSession)).status).toBe(401);

    const expired = await invite();
    await fixture.pool.query('update trip_invitations set expires_at=now() where id=$1', [
      expired.id,
    ]);
    expect((await accept(expired.code)).status).toBe(404);

    const invitation = await invite();
    const path = invitations() + '/' + invitation.id;
    expect((await request(owner, path.replace(trip, second), 'DELETE')).status).toBe(404);
    expect((await request(owner, path, 'DELETE')).status).toBe(204);
    // Re-revoking an already-revoked invitation returns 404
    expect((await request(owner, path, 'DELETE')).status).toBe(404);
    expect((await accept(invitation.code)).status).toBe(404);
    expect((await request(guest, '/trips/' + trip)).status).toBe(404);
    const activeMembers = await fixture.pool.query(
      'select count(*)::int as n from trip_members where trip_id=$1',
      [trip],
    );
    expect(activeMembers.rows[0].n).toBe(1);
  });

  it('enforces auth, owner-only management, input validation, trip scope and sole owner protection', async () => {
    const valid = { role: 'VIEWER', email: 'guest@example.com' };
    // Unauthenticated requests to all collaboration endpoints return 401
    expect((await request('', invitations(), 'GET')).status).toBe(401);
    expect((await request('', invitations(), 'POST', valid)).status).toBe(401);
    expect((await request('', membersPath(), 'GET')).status).toBe(401);
    expect((await request('', invitations() + '/' + trip, 'DELETE')).status).toBe(401);
    expect((await request('', memberPath(trip), 'PATCH', { role: 'VIEWER' })).status).toBe(401);
    expect((await request('', memberPath(trip), 'DELETE')).status).toBe(401);

    // Invalid UUIDs and invalid invitation payloads return 400 with zero persistence
    expect((await request(owner, '/v1/trips/not-a-uuid/members', 'GET')).status).toBe(400);
    expect((await request(owner, invitations() + '/not-a-uuid', 'DELETE')).status).toBe(400);
    expect(
      (await request(owner, memberPath('not-a-uuid'), 'PATCH', { role: 'VIEWER' })).status,
    ).toBe(400);
    for (const body of [
      { ...valid, role: 'OWNER' },
      { ...valid, email: 'bad' },
      { ...valid, email: '   ' },
      { ...valid, email: 'a'.repeat(245) + '@example.com' },
      { ...valid, tripId: second },
    ]) {
      expect((await request(owner, invitations(), 'POST', body)).status).toBe(400);
    }
    expect(
      (
        await fixture.pool.query(
          'select count(*)::int as n from trip_invitations where trip_id=$1',
          [trip],
        )
      ).rows[0].n,
    ).toBe(0);

    expect((await request(other, invitations(), 'POST', valid)).status).toBe(404);
    expect((await request(other, invitations(), 'GET')).status).toBe(404);
    expect((await request(other, membersPath(), 'GET')).status).toBe(404);

    const acceptedInvite = await invite('EDITOR');
    const m = await (await accept(acceptedInvite.code)).json();
    // Revoking an already-consumed invitation returns 404
    expect((await request(owner, invitations() + '/' + acceptedInvite.id, 'DELETE')).status).toBe(
      404,
    );

    expect((await request(guest, invitations(), 'POST', valid)).status).toBe(403);
    expect((await request(guest, invitations(), 'GET')).status).toBe(403);
    expect((await request(guest, memberPath(m.id), 'PATCH', { role: 'VIEWER' })).status).toBe(403);
    expect((await request(guest, memberPath(m.id), 'DELETE')).status).toBe(403);
    expect((await request(owner, memberPath(m.id).replace(trip, second), 'DELETE')).status).toBe(
      404,
    );
    expect((await request(owner, memberPath(m.id), 'PATCH', { role: 'OWNER' })).status).toBe(400);

    const {
      rows: [sole],
    } = await fixture.pool.query("select id from trip_members where trip_id=$1 and role='OWNER'", [
      trip,
    ]);
    expect((await request(owner, memberPath(sole.id), 'PATCH', { role: 'EDITOR' })).status).toBe(
      409,
    );
    expect((await request(owner, memberPath(sole.id), 'DELETE')).status).toBe(409);
    // Zero-mutation assertion after 409 sole-owner protection
    const ownerRow = await fixture.pool.query('select role, active from trip_members where id=$1', [
      sole.id,
    ]);
    expect(ownerRow.rows).toEqual([{ role: 'OWNER', active: true }]);
  });

  it('lists pending invitations for Owner, masks member emails for non-Owners, and exposes role/memberCount on GET /trips', async () => {
    const pending = await invite('VIEWER', 'pending@example.com');
    const revoked = await invite('EDITOR', 'revoked@example.com');
    expect((await request(owner, invitations() + '/' + revoked.id, 'DELETE')).status).toBe(204);
    const expired = await invite('VIEWER', 'expired@example.com');
    await fixture.pool.query(
      "update trip_invitations set expires_at=now()-interval '1 minute' where id=$1",
      [expired.id],
    );
    const joinedInvite = await invite('EDITOR', 'guest@example.com');
    const member = await (await accept(joinedInvite.code)).json();

    // Owner sees only active pending invitation without code or code_hash
    const ownerInvitesRes = await request(owner, invitations(), 'GET');
    expect(ownerInvitesRes.status).toBe(200);
    const ownerInvites = await ownerInvitesRes.json();
    expect(ownerInvites.items).toHaveLength(1);
    expect(ownerInvites.items[0]).toMatchObject({
      id: pending.id,
      tripId: trip,
      email: 'pending@example.com',
      role: 'VIEWER',
    });
    expect(ownerInvites.items[0]).not.toHaveProperty('code');
    expect(ownerInvites.items[0]).not.toHaveProperty('code_hash');

    // Non-Owner active member gets 403 on pending invitations
    expect((await request(guest, invitations(), 'GET')).status).toBe(403);

    // Owner sees members with displayName + email
    const ownerMembersRes = await request(owner, membersPath(), 'GET');
    expect(ownerMembersRes.status).toBe(200);
    const ownerMembers = await ownerMembersRes.json();
    expect(ownerMembers.items).toHaveLength(2);
    expect(ownerMembers.items[0]).toMatchObject({
      userId: ownerId,
      displayName: 'Owner User',
      email: 'owner@example.com',
      role: 'OWNER',
      status: 'ACTIVE',
    });
    expect(ownerMembers.items[1]).toMatchObject({
      id: member.id,
      userId: guestId,
      displayName: 'Guest User',
      email: 'guest@example.com',
      role: 'EDITOR',
      status: 'ACTIVE',
    });

    // Non-Owner active member sees members WITHOUT emails (PII protection)
    const guestMembersRes = await request(guest, membersPath(), 'GET');
    expect(guestMembersRes.status).toBe(200);
    const guestMembers = await guestMembersRes.json();
    expect(guestMembers.items).toHaveLength(2);
    for (const item of guestMembers.items) {
      expect(item).toHaveProperty('displayName');
      expect(item).not.toHaveProperty('email');
    }

    // GET /trips returns persisted role and active memberCount
    const guestTripsRes = await request(guest, '/trips', 'GET');
    expect(guestTripsRes.status).toBe(200);
    const guestTrips = await guestTripsRes.json();
    expect(guestTrips.items).toEqual([
      expect.objectContaining({ id: trip, role: 'EDITOR', memberCount: 2 }),
    ]);

    // Deactivation decrements active memberCount and removes trip from guest list
    expect((await request(owner, memberPath(member.id), 'DELETE')).status).toBe(204);
    const ownerTripsAfter = await (await request(owner, '/trips', 'GET')).json();
    const updatedTrip = ownerTripsAfter.items.find((item: { id: string }) => item.id === trip);
    expect(updatedTrip).toMatchObject({ role: 'OWNER', memberCount: 1 });
    const guestTripsAfter = await (await request(guest, '/trips', 'GET')).json();
    expect(guestTripsAfter.items).toEqual([]);
  });

  it('applies role changes immediately across activity CRUD, preserves references on removal and reuses the same ID on rejoin', async () => {
    const m = await (await accept((await invite()).code)).json();
    const itinerary = '/trips/' + trip + '/itinerary';
    const view = await (await request(guest, itinerary)).json();
    expect(view.role).toBe('VIEWER');
    const write = () =>
      request(guest, '/trips/' + trip + '/days/' + view.days[0].id + '/activities', 'POST', {
        title: 'Walk',
        startAt: '2026-12-01T09:00:00Z',
        endAt: '2026-12-01T10:00:00Z',
        expectedVersion: 0,
      });
    // US014-AC02: Viewer write denied with 403 and zero state mutation
    expect((await write()).status).toBe(403);
    expect(
      (await request(guest, '/trips/' + trip, 'PATCH', { title: 'Hijack', expectedVersion: 0 }))
        .status,
    ).toBe(403);
    const afterViewerDenied = await fixture.pool.query(
      'select count(*)::int as n from activities where trip_day_id=$1',
      [view.days[0].id],
    );
    expect(afterViewerDenied.rows[0].n).toBe(0);

    // US014-AC01: Promote to EDITOR -> can create, edit (PATCH), and delete activities, still 403 on Trip metadata write
    const update = await request(owner, memberPath(m.id), 'PATCH', { role: 'EDITOR' });
    expect(await update.json()).toEqual({ ...m, role: 'EDITOR' });
    const createdRes = await write();
    expect(createdRes.status).toBe(201);
    const createdActivity = await createdRes.json();
    const editedRes = await request(
      guest,
      '/trips/' + trip + '/activities/' + createdActivity.id,
      'PATCH',
      {
        title: 'Evening Walk',
        startAt: '2026-12-01T10:00:00Z',
        endAt: '2026-12-01T11:00:00Z',
        expectedVersion: 1,
      },
    );
    expect(editedRes.status).toBe(200);
    expect((await editedRes.json()).title).toBe('Evening Walk');
    const deletedRes = await request(
      guest,
      '/trips/' + trip + '/activities/' + createdActivity.id,
      'DELETE',
      { expectedVersion: 2 },
    );
    expect(deletedRes.status).toBe(204);
    expect(
      (
        await request(guest, '/trips/' + trip, 'PATCH', {
          title: 'Editor Trip Edit',
          expectedVersion: 0,
        })
      ).status,
    ).toBe(403);

    // US014-AC03 & US014-AC05: Deactivate preserves historical FK, denies private access, revokes pending codes, and reuses ID on rejoin
    const old = await invite();
    await fixture.pool.query(
      'create table historical_shares(member_id uuid references trip_members(id),amount bigint)',
    );
    await fixture.pool.query('insert into historical_shares values($1,12345)', [m.id]);
    expect((await request(owner, memberPath(m.id), 'DELETE')).status).toBe(204);
    // Re-updating or re-deleting an already-inactive member returns 404
    expect((await request(owner, memberPath(m.id), 'PATCH', { role: 'VIEWER' })).status).toBe(404);
    expect((await request(owner, memberPath(m.id), 'DELETE')).status).toBe(404);
    expect((await request(guest, '/trips/' + trip)).status).toBe(404);
    expect((await request(guest, itinerary)).status).toBe(404);
    expect((await request(guest, membersPath())).status).toBe(404);
    expect((await write()).status).toBe(404);
    expect((await accept(old.code)).status).toBe(404);
    expect(
      (
        await fixture.pool.query(
          'select active,amount from trip_members join historical_shares on member_id=id',
        )
      ).rows,
    ).toEqual([{ active: false, amount: '12345' }]);
    expect(await (await accept((await invite()).code)).json()).toEqual(m);
  });

  it('allows verified PROVIDER and ADMIN accounts to own Trips and accept invitations while enforcing BR41 isolation', async () => {
    const {
      rows: [providerUser],
    } = await fixture.pool.query(
      "insert into users(email,display_name,email_verified_at,auth_method,password_hash,role) values('provider@example.com','Provider User',now(),'password','fixture','TRAVELER') returning id",
    );
    // Simulate US025 server-side promotion from TRAVELER to PROVIDER
    const providerTrip = (
      await app.get(TripsService).create(providerUser.id, {
        title: 'Provider Da Nang',
        destination: 'Da Nang',
        startDate: '2026-12-01',
        endDate: '2026-12-02',
        timezone: 'UTC',
      })
    ).id;
    await fixture.pool.query("update users set role='PROVIDER' where id=$1", [providerUser.id]);
    const provider = (await app.get(SessionService).create(providerUser.id, false)).token;

    const {
      rows: [adminUser],
    } = await fixture.pool.query("select id from users where email='admin@example.com'");
    const adminTrip = (
      await app.get(TripsService).create(adminUser.id, {
        title: 'Admin Hoi An',
        destination: 'Hoi An',
        startDate: '2026-12-01',
        endDate: '2026-12-02',
        timezone: 'UTC',
      })
    ).id;

    // BR41: PROVIDER and ADMIN have zero implicit access to foreign private Trips (404)
    for (const sid of [provider, admin]) {
      expect((await request(sid, '/trips/' + trip)).status).toBe(404);
      expect((await request(sid, membersPath())).status).toBe(404);
      expect((await request(sid, invitations())).status).toBe(404);
      expect(
        (await request(sid, invitations(), 'POST', { email: 'guest@example.com', role: 'VIEWER' }))
          .status,
      ).toBe(404);
    }

    // Verified PROVIDER and ADMIN invitees can accept invitations to the Traveler's Trip
    const providerInvite = await invite('EDITOR', 'provider@example.com');
    const providerAccept = await accept(providerInvite.code, provider);
    expect(providerAccept.status).toBe(200);
    expect(await providerAccept.json()).toMatchObject({
      tripId: trip,
      userId: providerUser.id,
      role: 'EDITOR',
      status: 'ACTIVE',
    });

    const adminInvite = await invite('VIEWER', 'admin@example.com');
    const adminAccept = await accept(adminInvite.code, admin);
    expect(adminAccept.status).toBe(200);
    expect(await adminAccept.json()).toMatchObject({
      tripId: trip,
      userId: adminUser.id,
      role: 'VIEWER',
      status: 'ACTIVE',
    });

    // As non-owner active members, PROVIDER and ADMIN still receive 403 on owner-only actions & masked emails
    for (const sid of [provider, admin]) {
      expect((await request(sid, invitations(), 'GET')).status).toBe(403);
      expect(
        (await request(sid, invitations(), 'POST', { email: 'x@example.com', role: 'VIEWER' }))
          .status,
      ).toBe(403);
      const membersRes = await request(sid, membersPath(), 'GET');
      expect(membersRes.status).toBe(200);
      const members = (await membersRes.json()).items as Array<{
        id: string;
        role: string;
        email?: string;
      }>;
      for (const m of members) expect(m).not.toHaveProperty('email');
      const otherMember = members.find((m) => m.role === 'OWNER')!;
      expect(
        (await request(sid, memberPath(otherMember.id), 'PATCH', { role: 'VIEWER' })).status,
      ).toBe(403);
      expect((await request(sid, memberPath(otherMember.id), 'DELETE')).status).toBe(403);
    }

    // Both PROVIDER and ADMIN Trip Owners retain full owner management on their OWN Trips
    for (const [sid, ownedTrip, ownerEmail] of [
      [provider, providerTrip, 'provider@example.com'],
      [admin, adminTrip, 'admin@example.com'],
    ] as const) {
      const ownMembersRes = await request(sid, `/v1/trips/${ownedTrip}/members`, 'GET');
      expect(ownMembersRes.status).toBe(200);
      expect((await ownMembersRes.json()).items[0]).toMatchObject({
        email: ownerEmail,
        role: 'OWNER',
        status: 'ACTIVE',
      });

      const ownInvitesRes = await request(sid, `/v1/trips/${ownedTrip}/invitations`, 'GET');
      expect(ownInvitesRes.status).toBe(200);
      expect((await ownInvitesRes.json()).items).toEqual([]);

      // Create & revoke invitation
      const revocableRes = await request(sid, `/v1/trips/${ownedTrip}/invitations`, 'POST', {
        email: 'other@example.com',
        role: 'VIEWER',
      });
      expect(revocableRes.status).toBe(201);
      const revocable = await revocableRes.json();
      expect(
        (await request(sid, `/v1/trips/${ownedTrip}/invitations/${revocable.id}`, 'DELETE')).status,
      ).toBe(204);

      // Invite guest, change role EDITOR -> VIEWER, deactivate member
      const guestInvRes = await request(sid, `/v1/trips/${ownedTrip}/invitations`, 'POST', {
        email: 'guest@example.com',
        role: 'EDITOR',
      });
      expect(guestInvRes.status).toBe(201);
      const guestInv = await guestInvRes.json();
      const joinedRes = await accept(guestInv.code, guest);
      expect(joinedRes.status).toBe(200);
      const joined = await joinedRes.json();

      const patchRes = await request(sid, `/v1/trips/${ownedTrip}/members/${joined.id}`, 'PATCH', {
        role: 'VIEWER',
      });
      expect(patchRes.status).toBe(200);
      expect(await patchRes.json()).toMatchObject({ id: joined.id, role: 'VIEWER' });

      expect(
        (await request(sid, `/v1/trips/${ownedTrip}/members/${joined.id}`, 'DELETE')).status,
      ).toBe(204);
    }
  });
});
