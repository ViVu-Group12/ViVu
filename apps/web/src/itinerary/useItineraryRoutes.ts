import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiFailure } from '../api';
import type { ItineraryData } from './types';

type Vehicle = 'car' | 'bike';
type Leg = { distanceMeters: number; coordinates: [number, number][] };
type DayResults = Map<string, Result>;
type Result = Leg | 'failed' | 'stale';
export type RoutePin = { id: string; title: string; number: number; lat: number; lng: number };

function buildPlan(data: ItineraryData | null, vehicle: Vehicle) {
  if (!data) return [];
  return data.days.map((day) => {
    const pins: RoutePin[] = day.activities.flatMap(({ id, title, lat, lng }, index) =>
      lat != null && lng != null ? [{ id, title, lat, lng, number: index + 1 }] : [],
    );
    const legs = pins.slice(1).flatMap((to, i) => {
      const from = pins[i];
      if (from.lat === to.lat && from.lng === to.lng) return [];
      const pathFor = (mode: Vehicle) =>
        `/trips/${data.id}/days/${day.id}/routes/${from.id}?vehicle=${mode}&expectedVersion=${day.itineraryVersion}`;
      return [{ path: pathFor(vehicle), alternate: pathFor(vehicle === 'car' ? 'bike' : 'car') }];
    });
    return { id: day.id, pins, legs, excluded: day.activities.length - pins.length };
  });
}

function distance(legs: (Result | undefined)[], hasPair: boolean) {
  if (!hasPair) return '—';
  let meters = 0;
  for (const leg of legs) {
    if (typeof leg === 'string') return 'Unavailable';
    if (!leg) return 'Loading…';
    meters += leg.distanceMeters;
  }
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(2)} km`;
}

export function useItineraryRoutes(
  data: ItineraryData | null,
  dayId: string,
  onExpired: () => void,
) {
  const [vehicle, setVehicle] = useState<Vehicle>('car');
  const [attempt, setAttempt] = useState(0);
  const plan = useMemo(() => buildPlan(data, vehicle), [data, vehicle]);
  const completed = useRef(new Map<string, Leg>());
  const [results, setResults] = useState(new Map<string, DayResults>());
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    // Keep only matching, already authorized legs for this saved itinerary.
    const byDay = new Map<string, DayResults>();
    const queue: { path: string; id: string }[] = [];
    const retained = new Map<string, Leg>();
    for (const day of plan) {
      const values: DayResults = new Map();
      for (const { path, alternate } of day.legs) {
        const other = completed.current.get(alternate);
        if (other) retained.set(alternate, other);
        const cached = completed.current.get(path);
        if (cached) {
          values.set(path, cached);
          retained.set(path, cached);
        } else queue.push({ path, id: day.id });
      }
      byDay.set(day.id, values);
    }
    completed.current = retained;
    // Preserve other days' line arrays so background requests cannot reset the map camera.
    function record(id: string, path: string, value: Result) {
      byDay.set(id, new Map(byDay.get(id)).set(path, value));
    }
    async function worker() {
      while (!signal.aborted) {
        const next = queue.shift();
        if (!next) return;
        const { path, id } = next;
        try {
          const leg = await api<Leg>(path, { signal });
          if (signal.aborted) return;
          if (
            !Number.isSafeInteger(leg.distanceMeters) ||
            leg.distanceMeters < 0 ||
            !Array.isArray(leg.coordinates) ||
            leg.coordinates.length < 2 ||
            leg.coordinates.some(
              (point) =>
                !Array.isArray(point) ||
                point.length !== 2 ||
                !Number.isFinite(point[0]) ||
                !Number.isFinite(point[1]) ||
                Math.abs(point[0]) > 180 ||
                Math.abs(point[1]) > 90,
            )
          )
            throw new Error('Invalid route');
          completed.current.set(path, leg);
          record(id, path, leg);
        } catch (e) {
          if (signal.aborted) return;
          if (e instanceof ApiFailure && e.status === 401) {
            controller.abort();
            onExpired();
            return;
          }
          record(
            id,
            path,
            e instanceof ApiFailure && [404, 409].includes(e.status) ? 'stale' : 'failed',
          );
          if (e instanceof ApiFailure && [429, 503].includes(e.status)) {
            for (const remaining of queue.splice(0)) record(remaining.id, remaining.path, 'failed');
          }
        }
        setResults(new Map(byDay));
      }
    }
    const timer = window.setTimeout(() => {
      setResults(new Map(byDay));
      void worker();
      void worker();
    }, 100);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [plan, attempt, onExpired]);

  const current = plan.find((day) => day.id === dayId);
  const dayResults = results.get(dayId);
  const legs = useMemo(
    () => current?.legs.map(({ path }) => dayResults?.get(path)) ?? [],
    [current, dayResults],
  );
  const all = plan.flatMap((day) => day.legs.map(({ path }) => results.get(day.id)?.get(path)));
  const hasPair = plan.some((day) => day.pins.length > 1);
  const dayDistance = distance(legs, (current?.pins.length ?? 0) > 1);
  const tripDistance = distance(all, hasPair);
  const lines = useMemo(
    () => legs.flatMap((leg) => (leg && typeof leg !== 'string' ? [leg.coordinates] : [])),
    [legs],
  );
  return {
    vehicle,
    setVehicle,
    dayDistance,
    tripDistance,
    pins: current?.pins,
    lines,
    excluded: plan.reduce((sum, d) => sum + d.excluded, 0),
    failed: all.includes('failed'),
    stale: all.includes('stale'),
    retry: () => setAttempt((a) => a + 1),
  };
}
