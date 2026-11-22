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
    const trip = { id: tripId, ownerId, title: 'Hue', startDate: '2026-12-01', endDate: '2026-12-01', timezone: 'Asia/Ho_Chi_Minh', version: 0 };
    const { service, query } = harness([{ rows: [{ id: tripId }] }, { rows: [] }, { rows: [] }, { rows: [trip] }]);
    await expect(service.create(ownerId, { title: 'Hue', destination: 'Hue', startDate: '2026-12-01', endDate: '2026-12-01', timezone: 'Asia/Ho_Chi_Minh' })).resolves.toEqual(trip);
    expect(query.mock.calls.map(call => call[0])).toEqual(expect.arrayContaining([expect.stringContaining('insert into trip_members'), expect.stringContaining('generate_series')]));
  });

  it('hides a private Trip from a nonmember', async () => {
    const { service } = harness([{ rows: [] }]);
    await expect(service.get(ownerId, tripId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects an inverted date range before persistence', async () => {
    const { service, query } = harness([]);
    await expect(service.create(ownerId, { title: 'Bad', destination: 'X', startDate: '2026-12-02', endDate: '2026-12-01', timezone: 'UTC' })).rejects.toBeInstanceOf(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('rejects a stale version', async () => {
    const { service } = harness([{ rows: [{ owner_id: ownerId, version: 2, start_date: new Date('2026-12-01'), end_date: new Date('2026-12-03') }] }]);
    await expect(service.update(ownerId, tripId, { expectedVersion: 1 })).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires explicit deletion confirmation', async () => {
    const { service, query } = harness([]);
    await expect(service.remove(ownerId, tripId, 'wrong-id')).rejects.toBeInstanceOf(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });

  it('deletes only the locked selected Trip', async () => {
    const { service, query } = harness([{ rows: [{ owner_id: ownerId }] }, { rows: [] }]);
    await expect(service.remove(ownerId, tripId, tripId)).resolves.toBeUndefined();
    expect(query).toHaveBeenLastCalledWith('delete from trips where id=$1', [tripId]);
  });
});
