import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { ActivitiesService } from '../src/activities/activities.service.js';
import {
  ORDERING_SUGGESTION_PROVIDER,
  OpenAiOrderingSuggestionProvider,
  type OrderingSuggestionProvider,
} from '../src/activities/ordering-suggestion.provider.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('US007 itinerary ordering preview and confirmation', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  let service: ActivitiesService;
  let principal: string;
  let owner: string, editor: string, viewer: string, outsider: string;
  let trip: string, day: string, otherTrip: string, otherDay: string;
  let a: string, b: string, c: string, u: string;
  const mockSuggest = jest.fn<OrderingSuggestionProvider['suggest']>();

  beforeAll(async () => {
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const db = new Database(fixture.pool);
    service = new ActivitiesService(db);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({
        pool: fixture.pool,
        orm: db.orm,
        transaction: db.transaction.bind(db),
        ormTransaction: db.ormTransaction.bind(db),
      })
      .overrideProvider(ORDERING_SUGGESTION_PROVIDER)
      .useValue({ suggest: mockSuggest })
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
  });

  beforeEach(async () => {
    mockSuggest.mockReset();
    await fixture.pool.query('truncate users, auth_rate_limits cascade');
    [owner, editor, viewer, outsider] = Array.from({ length: 4 }, () => randomUUID());
    principal = owner;
    for (const id of [owner, editor, viewer, outsider]) {
      await fixture.pool.query('insert into users(id, email) values ($1, $2)', [
        id,
        `${id}@example.com`,
      ]);
    }
    [trip, otherTrip] = [randomUUID(), randomUUID()];
    [day, otherDay] = [randomUUID(), randomUUID()];
    for (const [tid, did] of [
      [trip, day],
      [otherTrip, otherDay],
    ]) {
      await fixture.pool.query(
        "insert into trips(id,owner_id,title,destination,start_date,end_date,timezone) values($1,$2,'Da Nang Trip','Da Nang','2026-12-01','2026-12-01','Asia/Ho_Chi_Minh')",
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
    ]) {
      await fixture.pool.query('insert into trip_members(trip_id,user_id,role) values($1,$2,$3)', [
        trip,
        uid,
        role,
      ]);
    }

    const createAct = async (title: string, h1: string, h2: string) =>
      (
        await service.create(owner, trip, day, {
          title,
          startAt: `2026-12-01T${h1}:00:00+07:00`,
          endAt: `2026-12-01T${h2}:00:00+07:00`,
          note: `${title} note`,
          expectedVersion: (await service.itinerary(owner, trip)).days[0].itineraryVersion,
          confirmOverlap: true,
        })
      ).id;

    // Order created: [a (pos 0), u (pos 1, unselected), b (pos 2), c (pos 3)], day itineraryVersion = 4
    a = await createAct('Han Market', '08', '09');
    u = await createAct('Lunch break', '12', '13');
    b = await createAct('Dragon Bridge', '15', '16');
    c = await createAct('My Khe Beach', '17', '18');
  });

  const postSuggest = (
    body: unknown,
    targetDay = day,
    targetTrip = trip,
    headers: Record<string, string> = {},
  ) =>
    fetch(`${base}/api/trips/${targetTrip}/days/${targetDay}/ordering-suggestions`, {
      method: 'POST',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'Content-Type': 'application/json',
        'X-ViVu-Request': '1',
        ...headers,
      },
      body: JSON.stringify(body),
    });

  const patchOrder = (
    body: unknown,
    targetDay = day,
    targetTrip = trip,
    headers: Record<string, string> = {},
  ) =>
    fetch(`${base}/api/trips/${targetTrip}/days/${targetDay}/activity-order`, {
      method: 'PATCH',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'Content-Type': 'application/json',
        'X-ViVu-Request': '1',
        ...headers,
      },
      body: JSON.stringify(body),
    });

  it('US007-AC01 & AC02: rejects empty/single/invalid selection and returns read-only preview without mutating DB', async () => {
    const before = (await service.itinerary(owner, trip)).days[0];
    for (const invalid of [
      { selectedActivityIds: [], expectedVersion: 4 },
      { selectedActivityIds: [a], expectedVersion: 4 },
      { selectedActivityIds: [a, a], expectedVersion: 4 },
      { selectedActivityIds: [a, randomUUID()], expectedVersion: 4 },
      { prompt: 'Plan a full Da Nang trip for me' },
      { selectedActivityIds: [a, b], expectedVersion: 4, extraField: 'inject' },
      {
        selectedActivityIds: Array.from({ length: 51 }, () => randomUUID()),
        expectedVersion: 4,
      },
      {
        selectedActivityIds: [a, b],
        expectedVersion: 4,
        transportPreference: 'x'.repeat(81),
      },
    ]) {
      const res = await postSuggest(invalid);
      expect(res.status).toBe(400);
    }
    expect(mockSuggest).not.toHaveBeenCalled();

    const afterInvalid = (await service.itinerary(owner, trip)).days[0];
    expect(afterInvalid.itineraryVersion).toBe(before.itineraryVersion);
    expect(afterInvalid.activities.map((x) => [x.id, x.position, x.version])).toEqual(
      before.activities.map((x) => [x.id, x.position, x.version]),
    );
    mockSuggest.mockResolvedValueOnce({
      orderedActivityIds: [c, a, b],
      rationale: 'Groups coastal and riverside stops together.',
      warnings: ['Afternoon traffic may increase near Dragon Bridge.'],
      routeHints: ['Start at My Khe Beach before heading west.'],
    });

    const ok = await postSuggest({
      selectedActivityIds: [a, b, c],
      expectedVersion: 4,
      transportPreference: 'Driving',
    });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({
      orderedActivityIds: [c, a, b],
      baseVersion: 4,
      rationale: 'Groups coastal and riverside stops together.',
      warnings: ['Afternoon traffic may increase near Dragon Bridge.'],
      routeHints: ['Start at My Khe Beach before heading west.'],
    });
    expect(mockSuggest).toHaveBeenCalledTimes(1);
    const sent = mockSuggest.mock.calls[0][0];
    expect(sent.activities.map((item) => item.id)).toEqual([a, b, c]);
    expect(sent.transportPreference).toBe('Driving');

    const after = (await service.itinerary(owner, trip)).days[0];
    expect(after.itineraryVersion).toBe(before.itineraryVersion);
    expect(after.activities.map((x) => [x.id, x.position, x.version])).toEqual(
      before.activities.map((x) => [x.id, x.position, x.version]),
    );
  });

  it('US007-AC03: rejects unknown, omitted, or duplicate IDs from the model without modifying the itinerary', async () => {
    for (const badModel of [
      { orderedActivityIds: [a, b, randomUUID()], rationale: 'bad', warnings: [], routeHints: [] },
      { orderedActivityIds: [a, b], rationale: 'omitted', warnings: [], routeHints: [] },
      { orderedActivityIds: [a, a, b], rationale: 'dup', warnings: [], routeHints: [] },
      { orderedActivityIds: [c, a, b], rationale: '   ', warnings: [], routeHints: [] },
      {
        orderedActivityIds: [c, a, b],
        rationale: 'ok',
        warnings: [],
        routeHints: [],
        unexpected: true,
      },
    ]) {
      mockSuggest.mockResolvedValueOnce(badModel);
      const res = await postSuggest({ selectedActivityIds: [a, b, c], expectedVersion: 4 });
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ code: 'INVALID_ORDERING_OUTPUT' });
    }
    const dayState = (await service.itinerary(owner, trip)).days[0];
    expect(dayState.itineraryVersion).toBe(4);
    expect(dayState.activities.map((x) => x.id)).toEqual([a, u, b, c]);
  });

  it('US007-AC04 & AC07: returns 503 when LLM fails while manual version-checked reorder works without an LLM', async () => {
    mockSuggest.mockRejectedValueOnce(new Error('model offline'));
    const failed = await postSuggest({ selectedActivityIds: [a, b, c], expectedVersion: 4 });
    expect(failed.status).toBe(503);

    const noProvider = new ActivitiesService(new Database(fixture.pool));
    await expect(
      noProvider.suggestOrder(owner, trip, day, {
        selectedActivityIds: [a, b, c],
        expectedVersion: 4,
      }),
    ).rejects.toMatchObject({ status: 503 });

    const manual = await noProvider.applyOrder(owner, trip, day, {
      selectedActivityIds: [a, b, c],
      orderedActivityIds: [c, a, b],
      expectedVersion: 4,
    });
    expect(manual).toEqual({ orderedActivityIds: [c, a, b], itineraryVersion: 5 });
  });

  it('US007-AC05: confirms order atomically as Editor/Owner while keeping unselected entries, dates, and times intact', async () => {
    principal = editor;
    const before = (await service.itinerary(editor, trip)).days[0].activities;
    const beforeTimes = new Map(before.map((x) => [x.id, [x.startAt, x.endAt, x.title, x.note]]));

    const res = await patchOrder({
      selectedActivityIds: [a, b, c],
      orderedActivityIds: [c, a, b],
      expectedVersion: 4,
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      orderedActivityIds: [c, a, b],
      itineraryVersion: 5,
    });

    const afterDay = (await service.itinerary(owner, trip)).days[0];
    expect(afterDay.date).toBe('2026-12-01');
    expect(afterDay.itineraryVersion).toBe(5);
    // Selected occupied positions [0, 2, 3]; unselected 'u' remains untouched at position 1!
    expect(afterDay.activities.map((x) => [x.id, x.position])).toEqual([
      [c, 0],
      [u, 1],
      [a, 2],
      [b, 3],
    ]);
    const uAfter = afterDay.activities.find((x) => x.id === u)!;
    expect(uAfter.version).toBe(0);
    for (const selectedId of [a, b, c]) {
      expect(afterDay.activities.find((x) => x.id === selectedId)!.version).toBe(1);
    }
    for (const item of afterDay.activities) {
      expect([item.startAt, item.endAt, item.title, item.note]).toEqual(beforeTimes.get(item.id));
    }
  });

  it('US007-AC05: normalizes duplicate legacy positions while preserving unselected order and version', async () => {
    await fixture.pool.query('update activities set position = 0 where trip_day_id = $1', [day]);
    const beforeDay = (await service.itinerary(owner, trip)).days[0];
    const selectedIds = beforeDay.activities.filter((x) => x.id !== u).map((x) => x.id);
    const reversed = [...selectedIds].reverse();

    const res = await patchOrder({
      selectedActivityIds: selectedIds,
      orderedActivityIds: reversed,
      expectedVersion: beforeDay.itineraryVersion,
    });
    expect(res.status).toBe(200);

    const afterDay = (await service.itinerary(owner, trip)).days[0];
    expect(afterDay.itineraryVersion).toBe(beforeDay.itineraryVersion + 1);
    expect(new Set(afterDay.activities.map((x) => x.position)).size).toBe(4);
    expect(afterDay.activities.find((x) => x.id === u)!.version).toBe(0);
    expect(afterDay.activities.filter((x) => x.id !== u).map((x) => x.id)).toEqual(reversed);
  });

  it('US007-AC06: rejects stale versions, Viewers, outsiders, foreign days, mismatched permutations, CSRF, and concurrent writes', async () => {
    const secondDay = randomUUID();
    await fixture.pool.query("update trips set end_date = '2026-12-02' where id = $1", [trip]);
    await fixture.pool.query("insert into trip_days(id,trip_id,date) values($1,$2,'2026-12-02')", [
      secondDay,
      trip,
    ]);
    const secondDayActivity = (
      await service.create(owner, trip, secondDay, {
        title: 'Marble Mountains',
        startAt: '2026-12-02T09:00:00+07:00',
        endAt: '2026-12-02T11:00:00+07:00',
        note: '',
        expectedVersion: 0,
        confirmOverlap: true,
      })
    ).id;
    const beforeRejections = (await service.itinerary(owner, trip)).days[0];

    // Viewer 403
    principal = viewer;
    expect((await postSuggest({ selectedActivityIds: [a, b], expectedVersion: 4 })).status).toBe(
      403,
    );
    expect(
      (
        await patchOrder({
          selectedActivityIds: [a, b],
          orderedActivityIds: [b, a],
          expectedVersion: 4,
        })
      ).status,
    ).toBe(403);

    // Outsider 404
    principal = outsider;
    expect((await postSuggest({ selectedActivityIds: [a, b], expectedVersion: 4 })).status).toBe(
      404,
    );
    expect(
      (
        await patchOrder({
          selectedActivityIds: [a, b],
          orderedActivityIds: [b, a],
          expectedVersion: 4,
        })
      ).status,
    ).toBe(404);

    // Foreign day / cross-trip activity 404 or 400
    principal = owner;
    expect(
      (await postSuggest({ selectedActivityIds: [a, b], expectedVersion: 4 }, otherDay, trip))
        .status,
    ).toBe(404);
    expect(
      (
        await patchOrder(
          { selectedActivityIds: [a, b], orderedActivityIds: [b, a], expectedVersion: 4 },
          otherDay,
          trip,
        )
      ).status,
    ).toBe(404);

    // Same-trip cross-day activity ID rejected with 400
    expect(
      (await postSuggest({ selectedActivityIds: [a, secondDayActivity], expectedVersion: 4 }))
        .status,
    ).toBe(400);
    expect(
      (
        await patchOrder({
          selectedActivityIds: [a, secondDayActivity],
          orderedActivityIds: [secondDayActivity, a],
          expectedVersion: 4,
        })
      ).status,
    ).toBe(400);

    // Mismatched permutation 400
    expect(
      (
        await patchOrder({
          selectedActivityIds: [a, b],
          orderedActivityIds: [a, c],
          expectedVersion: 4,
        })
      ).status,
    ).toBe(400);

    // Stale version 409
    expect((await postSuggest({ selectedActivityIds: [a, b], expectedVersion: 3 })).status).toBe(
      409,
    );
    expect(
      (
        await patchOrder({
          selectedActivityIds: [a, b],
          orderedActivityIds: [b, a],
          expectedVersion: 3,
        })
      ).status,
    ).toBe(409);

    // Untrusted browser CSRF Origin rejected 403
    expect(
      (
        await patchOrder(
          { selectedActivityIds: [a, b], orderedActivityIds: [b, a], expectedVersion: 4 },
          day,
          trip,
          { Origin: 'https://evil.example', Cookie: 'session=abc' },
        )
      ).status,
    ).toBe(403);

    // Verify zero DB mutation across all rejected operations
    const afterRejections = (await service.itinerary(owner, trip)).days[0];
    expect(afterRejections.itineraryVersion).toBe(beforeRejections.itineraryVersion);
    expect(afterRejections.activities.map((x) => [x.id, x.position, x.version])).toEqual(
      beforeRejections.activities.map((x) => [x.id, x.position, x.version]),
    );

    // Concurrent PATCH on same expectedVersion: exactly one 200 and one 409
    const concurrent = await Promise.all([
      patchOrder({ selectedActivityIds: [a, b], orderedActivityIds: [b, a], expectedVersion: 4 }),
      patchOrder({ selectedActivityIds: [b, c], orderedActivityIds: [c, b], expectedVersion: 4 }),
    ]);
    expect(concurrent.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('enforces per-user rate limit (429) on ordering suggestions', async () => {
    mockSuggest.mockResolvedValue({
      orderedActivityIds: [b, a],
      rationale: 'Short swap.',
      warnings: [],
      routeHints: [],
    });
    for (let i = 0; i < 20; i++) {
      const ok = await postSuggest({ selectedActivityIds: [a, b], expectedVersion: 4 });
      expect(ok.status).toBe(200);
    }
    const limited = await postSuggest({ selectedActivityIds: [a, b], expectedVersion: 4 });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBeTruthy();
  });
});

describe('OpenAiOrderingSuggestionProvider unit boundary', () => {
  it('sends store:false strict json_schema and maps missing config / HTTP error to 503', async () => {
    const provider = new OpenAiOrderingSuggestionProvider();
    const prevKey = process.env.OPENAI_API_KEY;
    const prevModel = process.env.VIVU_ORDERING_MODEL;
    const prevOpenAiModel = process.env.OPENAI_MODEL;
    const prevFetch = globalThis.fetch;
    try {
      delete process.env.OPENAI_API_KEY;
      delete process.env.VIVU_ORDERING_MODEL;
      delete process.env.OPENAI_MODEL;
      await expect(
        provider.suggest({
          destination: 'Da Nang',
          date: '2026-12-01',
          timezone: 'Asia/Ho_Chi_Minh',
          activities: [],
        }),
      ).rejects.toMatchObject({ status: 503 });

      process.env.OPENAI_API_KEY = 'sk-test';
      process.env.OPENAI_MODEL = 'gpt-4o-mini';
      const fetchMock = jest.fn<typeof fetch>().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'completed',
            output: [
              {
                type: 'message',
                content: [
                  {
                    type: 'output_text',
                    text: JSON.stringify({
                      orderedActivityIds: ['1', '2'],
                      rationale: 'Order Rationale',
                      warnings: [],
                      routeHints: [],
                    }),
                  },
                ],
              },
            ],
          }),
        ),
      );
      globalThis.fetch = fetchMock;
      const out = await provider.suggest({
        destination: 'Da Nang',
        date: '2026-12-01',
        timezone: 'Asia/Ho_Chi_Minh',
        activities: [
          { id: '1', title: 'A', startAt: 't1', endAt: 't2', note: '', position: 0 },
          { id: '2', title: 'B', startAt: 't3', endAt: 't4', note: '', position: 1 },
        ],
      });
      expect(out).toMatchObject({ orderedActivityIds: ['1', '2'], rationale: 'Order Rationale' });
      const reqBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
      expect(reqBody.model).toBe('gpt-4o-mini');
      expect(reqBody.store).toBe(false);
      expect(reqBody.text.format).toMatchObject({ type: 'json_schema', strict: true });

      fetchMock.mockResolvedValueOnce(new Response('bad gateway', { status: 502 }));
      await expect(
        provider.suggest({
          destination: 'Da Nang',
          date: '2026-12-01',
          timezone: 'Asia/Ho_Chi_Minh',
          activities: [],
        }),
      ).rejects.toMatchObject({ status: 503 });
    } finally {
      globalThis.fetch = prevFetch;
      if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevKey;
      if (prevModel === undefined) delete process.env.VIVU_ORDERING_MODEL;
      else process.env.VIVU_ORDERING_MODEL = prevModel;
      if (prevOpenAiModel === undefined) delete process.env.OPENAI_MODEL;
      else process.env.OPENAI_MODEL = prevOpenAiModel;
    }
  });
});
