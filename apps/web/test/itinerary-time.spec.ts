import { describe, expect, it } from 'vitest';
import { localTime, zonedInstant } from '../src/itinerary/time';

describe('Trip timezone wall-clock input', () => {
  it('converts independently of the browser timezone and round-trips seconds', () => {
    expect(zonedInstant('2026-12-01', '09:30', 'Asia/Ho_Chi_Minh')).toBe(
      '2026-12-01T02:30:00.000Z',
    );
    expect(localTime('2026-12-01T02:30:15Z', 'Asia/Ho_Chi_Minh')).toBe('09:30:15');
    expect(zonedInstant('2026-12-01', '09:30', 'Asia/Kathmandu')).toBe('2026-12-01T03:45:00.000Z');
  });
  it('rejects nonexistent and ambiguous daylight-saving wall times', () => {
    expect(() => zonedInstant('2026-03-08', '02:30', 'America/New_York')).toThrow(/does not exist/);
    expect(() => zonedInstant('2026-11-01', '01:30', 'America/New_York')).toThrow(/occurs twice/);
    expect(zonedInstant('2026-03-08', '03:30', 'America/New_York')).toBe(
      '2026-03-08T07:30:00.000Z',
    );
  });
});
