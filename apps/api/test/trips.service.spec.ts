import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { TripsService } from '../src/trips/trips.service.js';

const ownerId = '11111111-1111-4111-8111-111111111111';
const tripId = '22222222-2222-4222-8222-222222222222';
function harness(results: Array<{ rows: any[]; rowCount?: number }>) {
  const query: jest.Mock = jest.fn(async () => {
    const next = results.shift();
    if (!next) throw new Error('Unexpected query');
    return { ...next, rowCount: next.rowCount ?? next.rows.length };
  });
  const db = { pool: { query }, transaction: async (work: any) => work({ query }) } as any;
  return { service: new TripsService(db), query };
}

describe('TripsService US003/US004', () => {
  it('creates Trip, Owner and inclusive TripDays in one transaction', async () => {
    const trip = {
      id: tripId,
      ownerId,
      title: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      timezone: 'Asia/Ho_Chi_Minh',
      version: 0,
    };
    const { service, query } = harness([
      { rows: [{ id: tripId }] },
      { rows: [] },
      { rows: [] },
      { rows: [trip] },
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
    expect(query.mock.calls.map((call) => call[0])).toEqual(
      expect.arrayContaining([
        expect.stringContaining('insert into trip_members'),
        expect.stringContaining('generate_series'),
      ]),
    );
  });

  it('hides a private Trip from a nonmember', async () => {
    const { service } = harness([{ rows: [] }]);
    await expect(service.get(ownerId, tripId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists trips with separate count query preserving true total', async () => {
    const trip = {
      id: tripId,
      ownerId,
      title: 'Hue',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      timezone: 'Asia/Ho_Chi_Minh',
      version: 0,
    };
    const { service } = harness([{ rows: [{ total: 5 }] }, { rows: [trip] }]);
    await expect(service.list(ownerId, 1, 20)).resolves.toEqual({
      page: 1,
      pageSize: 20,
      total: 5,
      items: [trip],
    });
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
    const { service } = harness([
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
    await expect(service.update(ownerId, tripId, { expectedVersion: 1 })).rejects.toBeInstanceOf(
      ConflictException,
    );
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
      { rows: [updated] }, // select updated
    ]);
    await expect(
      service.update(ownerId, tripId, { title: 'Updated Title', expectedVersion: 0 }),
    ).resolves.toEqual(updated);
    expect(
      query.mock.calls.find(
        (call) => typeof call[0] === 'string' && call[0].includes('update trips'),
      )?.[1],
    ).toEqual(expect.arrayContaining(['2026-12-01', '2026-12-03']));
  });

  it('requires explicit deletion confirmation', async () => {
    const { service, query } = harness([]);
    await expect(service.remove(ownerId, tripId, 'wrong-id')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('deletes only the locked selected Trip', async () => {
    const { service, query } = harness([{ rows: [{ owner_id: ownerId }] }, { rows: [] }]);
    await expect(service.remove(ownerId, tripId, tripId)).resolves.toBeUndefined();
    expect(query).toHaveBeenLastCalledWith('delete from trips where id=$1', [tripId]);
  });
});
