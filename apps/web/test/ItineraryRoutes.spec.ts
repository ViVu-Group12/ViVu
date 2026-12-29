import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { useItineraryRoutes } from '../src/itinerary/useItineraryRoutes';
import type { ItineraryData } from '../src/itinerary/types';

function trip(...days: (number | null)[][]): ItineraryData {
  return {
    id: 't',
    title: 'Hanoi',
    destination: 'Hanoi',
    timezone: 'UTC',
    role: 'VIEWER',
    days: days.map((points, i) => ({
      id: 'd' + i,
      date: '2026-12-01',
      itineraryVersion: 3,
      activities: points.map((lat, j) => ({
        id: 'a' + j,
        title: 'Stop ' + j,
        tripDayId: 'd' + i,
        lat,
        lng: lat == null ? null : 105,
        position: j,
        version: 1,
        startAt: '',
        endAt: '',
        note: '',
      })),
    })),
  };
}
const response = (distanceMeters: number) =>
  Response.json({
    distanceMeters,
    coordinates: [
      [105, 21],
      [105, 22],
    ],
  });
afterEach(() => vi.unstubAllGlobals());
describe('US028 saved road legs', () => {
  it('sums unrounded metres across days and skips unlocated and duplicate points without overnight calls', async () => {
    const data = trip([21, null, 22, 22], [14], [23, 24], []);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(1004))
      .mockResolvedValueOnce(response(603));
    vi.stubGlobal('fetch', fetcher);
    const expired = vi.fn();
    const { result, rerender } = renderHook((day) => useItineraryRoutes(data, day, expired), {
      initialProps: 'd0',
    });
    await waitFor(() => expect(result.current.tripDistance).toBe('1.61 km'));
    expect(result.current.dayDistance).toBe('1.00 km');
    expect(result.current.pins?.map((p) => p.number)).toEqual([1, 3, 4]);
    expect(result.current.excluded).toBe(1);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(
      ['d0', 'd2'].map((day) => `/api/trips/t/days/${day}/routes/a0?vehicle=car&expectedVersion=3`),
    );
    rerender('d1');
    expect(result.current.dayDistance).toBe('—');
    expect(result.current.lines).toEqual([]);
    rerender('d2');
    expect(result.current.dayDistance).toBe('603 m');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('reuses both vehicles until the saved day version changes', async () => {
    const fetcher = vi.fn();
    for (const meters of [100, 200, 300, 400]) fetcher.mockResolvedValueOnce(response(meters));
    vi.stubGlobal('fetch', fetcher);
    const expired = vi.fn();
    const { result, rerender } = renderHook((data) => useItineraryRoutes(data, 'd0', expired), {
      initialProps: trip([21, 22]),
    });
    await waitFor(() => expect(result.current.dayDistance).toBe('100 m'));
    act(() => result.current.setVehicle('bike'));
    await waitFor(() => expect(result.current.dayDistance).toBe('200 m'));
    act(() => result.current.setVehicle('car'));
    await waitFor(() => expect(result.current.dayDistance).toBe('100 m'));
    expect(fetcher).toHaveBeenCalledTimes(2);

    const next = trip([21, 22]);
    next.days[0].itineraryVersion++;
    rerender(next);
    await waitFor(() => expect(result.current.dayDistance).toBe('300 m'));
    act(() => result.current.setVehicle('bike'));
    await waitFor(() => expect(result.current.dayDistance).toBe('400 m'));
    expect(fetcher.mock.calls.slice(2).map(([url]) => url)).toEqual(
      ['car', 'bike'].map(
        (mode) => `/api/trips/t/days/d0/routes/a0?vehicle=${mode}&expectedVersion=4`,
      ),
    );
  });
  it('never sends empty, single or coincident stops to Goong', async () => {
    const data = trip([], [null, 21], [22, 22]);
    const fetcher = vi.fn(),
      expired = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const { result } = renderHook(() => useItineraryRoutes(data, 'd2', expired));
    expect(result.current.tripDistance).toBe('0 m');
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 150)));
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('cancels old responses after a mode change and reloads a new committed order', async () => {
    const data = trip([21, 22]);
    let done!: (r: Response) => void;
    const fetcher = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            done = resolve;
          }),
      )
      .mockResolvedValueOnce(response(950))
      .mockResolvedValueOnce(response(850));
    vi.stubGlobal('fetch', fetcher);
    const expired = vi.fn();
    const { result, rerender } = renderHook((plan) => useItineraryRoutes(plan, 'd0', expired), {
      initialProps: data,
    });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    act(() => result.current.setVehicle('bike'));
    await waitFor(() => expect(result.current.tripDistance).toBe('950 m'));
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => done(response(12345)));
    expect(result.current.dayDistance).toBe('950 m');
    const next = trip([21, 22]);
    next.days[0].activities.reverse();
    next.days[0].itineraryVersion++;
    rerender(next);
    expect(result.current.lines).toEqual([]);
    await waitFor(() => expect(result.current.dayDistance).toBe('850 m'));
    expect(fetcher.mock.calls.at(-1)?.[0]).toContain('routes/a1?vehicle=bike&expectedVersion=4');
    rerender(trip([21]));
    expect(result.current.tripDistance).toBe('—');
  });
  it('keeps working legs but never reports partial totals and retries only failed legs', async () => {
    const data = trip([21, 22], [14, 15]);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(120))
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(response(350));
    vi.stubGlobal('fetch', fetcher);
    const expired = vi.fn();
    const { result } = renderHook(() => useItineraryRoutes(data, 'd0', expired));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.tripDistance).toBe('Unavailable');
    expect(result.current.dayDistance).toBe('120 m');
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.tripDistance).toBe('470 m'));
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it.each([401, 404, 409, 429, 503])('handles HTTP %i', async (status) => {
    const data = trip([21, 22]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status })),
    );
    const expired = vi.fn();
    const { result } = renderHook(() => useItineraryRoutes(data, 'd0', expired));
    await waitFor(() => {
      if (status === 401) expect(expired).toHaveBeenCalledOnce();
      else if (status === 404 || status === 409) expect(result.current.stale).toBe(true);
      else expect(result.current.failed).toBe(true);
    });
    expect(result.current.pins).toHaveLength(2);
    expect(result.current.lines).toEqual([]);
  });
});
