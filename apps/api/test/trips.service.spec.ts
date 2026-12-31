import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { drizzle } from 'drizzle-orm/node-postgres';
import { TripsService } from '../src/trips/trips.service.js';
import * as schema from '../src/db/index.js';

const ownerId = '11111111-1111-4111-8111-111111111111';
const tripId = '22222222-2222-4222-8222-222222222222';

function toCamel(s: string) {
  return s.replace(/_([a-z])/g, (_, g) => g.toUpperCase());
}

function rowToArray(sqlText: string, row: any) {
  if (Array.isArray(row)) return row;
  if (typeof row !== 'object' || row === null) return [row];

  if (/count\(\*\)/i.test(sqlText)) {
    return [row.total ?? row.count ?? 0];
  }

  const selectMatch = sqlText.match(/select\s+(.*?)\s+from/i);
  const returningMatch = sqlText.match(/returning\s+(.*)$/i);
  const colsPart = selectMatch ? selectMatch[1] : returningMatch ? returningMatch[1] : '';

  if (!colsPart) return Object.values(row);

  const cols = colsPart.split(',').map((c) => {
    const raw = c.trim().split(/\s+/)[0].replace(/"/g, '');
    return raw.split('.').pop()!;
  });

  return cols.map((col) => {
    const camel = toCamel(col);
    const capitalized = camel.charAt(0).toUpperCase() + camel.slice(1);
    if (camel in row) return row[camel];
    if (col in row) return row[col];
    return row['current' + capitalized];
  });
}

function harness(results: Array<{ rows: any[]; rowCount?: number }>) {
  const recordedQueries: string[] = [];
  const query: jest.Mock = jest.fn(async (config: any, _values?: any) => {
    const text = typeof config === 'string' ? config : config.text;
    recordedQueries.push(text);
    if (text === 'begin' || text === 'commit' || text === 'rollback') {
      return { rows: [], rowCount: 0 };
    }
    const next = results.shift();
    if (!next) throw new Error(`Unexpected query: ${text}`);
    const rows = next.rows.map((r) => rowToArray(text, r));
    return { rows, rowCount: next.rowCount ?? rows.length };
  });

  const client = { query };
  const orm = drizzle(client as any, { schema });
  const db = {
    pool: client,
    orm,
    ormTransaction: async (work: any) => work(orm),
  } as any;

  return { service: new TripsService(db), query, recordedQueries };
}

describe('TripsService US003/US004', () => {
  it('creates inclusive TripDays for accepted full ISO timestamps', async () => {
    const trip = {
      id: tripId,
      ownerId,
      title: 'Hue',
      destination: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      timezone: 'UTC',
      budget: null,
      version: 0,
    };
    const { service, query } = harness([
      { rows: [{ id: tripId }] },
      { rows: [] },
      { rows: [] },
      { rows: [{ ...trip, budgetVnd: null }] },
    ]);
    await expect(
      service.create(ownerId, {
        title: 'Hue',
        destination: 'Hue',
        startDate: '2026-12-01T23:00:00-07:00',
        endDate: '2026-12-03T00:00:00Z',
        timezone: 'UTC',
      }),
    ).resolves.toEqual(trip);
    const insert = query.mock.calls.find((call) =>
      String((call[0] as any)?.text).includes('insert into "trip_days"'),
    );
    expect(insert?.[1]).toEqual(expect.arrayContaining(['2026-12-01', '2026-12-02', '2026-12-03']));
  });
  it('normalizes supplied timestamps when extending a Trip date range', async () => {
    const trip = {
      id: tripId,
      ownerId,
      title: 'Hue',
      destination: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-04',
      timezone: 'UTC',
      budget: null,
      version: 1,
    };
    const { service, query } = harness([
      {
        rows: [
          {
            id: tripId,
            owner_id: ownerId,
            version: 0,
            currentStartDate: '2026-12-01',
            currentEndDate: '2026-12-03',
          },
        ],
      },
      { rows: [{ count: 0 }] },
      { rows: [] },
      { rows: [] },
      { rows: [] },
      { rows: [{ ...trip, budgetVnd: null }] },
    ]);
    await expect(
      service.update(ownerId, tripId, { endDate: '2026-12-04T00:00:00Z', expectedVersion: 0 }),
    ).resolves.toEqual(trip);
    const insert = query.mock.calls.find((call) =>
      String((call[0] as any)?.text).includes('insert into "trip_days"'),
    );
    expect(insert?.[1]).toEqual(
      expect.arrayContaining(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']),
    );
  });
  it('creates Trip, Owner and inclusive TripDays in one transaction', async () => {
    const trip = {
      id: tripId,
      ownerId,
      title: 'Hue',
      destination: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      timezone: 'Asia/Ho_Chi_Minh',
      budget: null,
      version: 0,
    };
    const { service, recordedQueries } = harness([
      { rows: [{ id: tripId }] },
      { rows: [] },
      { rows: [] },
      { rows: [{ ...trip, budgetVnd: null }] },
    ]);
    await expect(
      service.create(ownerId, {
        title: 'Hue',
        destination: 'Hue',
        startDate: '2026-12-01',
        endDate: '2026-12-01',
        timezone: 'Asia/Ho_Chi_Minh',
      }),
    ).resolves.toEqual(trip);
    expect(recordedQueries).toEqual(
      expect.arrayContaining([
        expect.stringContaining('insert into "trip_members"'),
        expect.stringContaining('insert into "trip_days"'),
      ]),
    );
  });

  it('hides a private Trip from a nonmember', async () => {
    const { service } = harness([{ rows: [] }]);
    await expect(service.get(ownerId, tripId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists trips with separate count query preserving true total and serialized VND budgets', async () => {
    const trip = {
      id: tripId,
      ownerId,
      title: 'Hue',
      destination: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      timezone: 'Asia/Ho_Chi_Minh',
      budget: '9007199254740993',
      version: 0,
      role: 'OWNER',
    };
    const { service } = harness([
      { rows: [{ total: 5 }] },
      { rows: [{ ...trip, budgetVnd: '9007199254740993' }] },
      { rows: [[tripId, 2]] },
    ]);
    await expect(service.list(ownerId, 1, 20)).resolves.toEqual({
      page: 1,
      pageSize: 20,
      total: 5,
      items: [{ ...trip, memberCount: 2 }],
    });
  });

  it('serializes persisted zero and null VND budgets when reading a single Trip', async () => {
    const base = {
      id: tripId,
      ownerId,
      title: 'Hue',
      destination: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      timezone: 'Asia/Ho_Chi_Minh',
      version: 2,
      role: 'OWNER',
    };
    const { service } = harness([
      { rows: [{ ...base, budgetVnd: '0' }] },
      { rows: [{ ...base, budgetVnd: null }] },
    ]);
    await expect(service.get(ownerId, tripId)).resolves.toEqual({ ...base, budget: '0' });
    await expect(service.get(ownerId, tripId)).resolves.toEqual({ ...base, budget: null });
  });

  it('rejects an inverted date range before persistence', async () => {
    const { service, query } = harness([]);
    await expect(
      service.create(ownerId, {
        title: 'Bad',
        destination: 'X',
        startDate: '2026-12-02',
        endDate: '2026-12-01',
        timezone: 'UTC',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('rejects trips exceeding maximum duration of 365 days', async () => {
    const { service, query } = harness([]);
    await expect(
      service.create(ownerId, {
        title: 'Long',
        destination: 'X',
        startDate: '2026-01-01',
        endDate: '2028-01-01',
        timezone: 'UTC',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('rejects a stale version', async () => {
    const { service, query } = harness([
      {
        rows: [
          {
            owner_id: ownerId,
            version: 2,
            currentStartDate: '2026-12-01',
            currentEndDate: '2026-12-03',
          },
        ],
      },
    ]);
    await expect(service.update(ownerId, tripId, { expectedVersion: 1 })).rejects.toMatchObject({
      status: 409,
      response: { code: 'STALE_TRIP_VERSION' },
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('updates trip partially without shifting dates', async () => {
    const updated = {
      id: tripId,
      ownerId,
      title: 'Updated Title',
      destination: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      timezone: 'Asia/Ho_Chi_Minh',
      budget: '500000',
      version: 1,
    };
    const { service, query } = harness([
      {
        rows: [
          {
            id: tripId,
            owner_id: ownerId,
            version: 0,
            currentStartDate: '2026-12-01',
            currentEndDate: '2026-12-03',
          },
        ],
      }, // current
      { rows: [{ count: 0 }] }, // outside activities check
      { rows: [] }, // insert days
      { rows: [] }, // delete days
      { rows: [] }, // update trips
      { rows: [{ ...updated, budgetVnd: '500000' }] }, // select updated
    ]);
    await expect(
      service.update(ownerId, tripId, { title: 'Updated Title', expectedVersion: 0 }),
    ).resolves.toEqual(updated);
    const updateCall = query.mock.calls.find((call) => {
      const text = typeof call[0] === 'string' ? call[0] : (call[0] as any)?.text;
      return typeof text === 'string' && text.includes('update "trips"');
    });
    expect(updateCall?.[1]).toEqual(expect.arrayContaining(['2026-12-01', '2026-12-03']));
  });

  it('requires explicit deletion confirmation', async () => {
    const { service, query } = harness([]);
    await expect(service.remove(ownerId, tripId, 'wrong-id')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('deletes only the locked selected Trip', async () => {
    const { service, query } = harness([
      { rows: [{ owner_id: ownerId }] },
      { rows: [] },
      { rows: [] },
    ]);
    await expect(service.remove(ownerId, tripId, tripId)).resolves.toBeUndefined();
    const deleteCall = query.mock.calls.find((call) => {
      const text = typeof call[0] === 'string' ? call[0] : (call[0] as any)?.text;
      return typeof text === 'string' && text.includes('delete from "trips"');
    });
    expect(deleteCall?.[1]).toEqual([tripId]);
  });
});
