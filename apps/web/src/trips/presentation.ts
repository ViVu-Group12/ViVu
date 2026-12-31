import type { PlannerTrip } from './types';
import { parseTripDate } from './dates';
import danang from '../assets/planner/danang.png';
import halong from '../assets/planner/halong.png';
import hoian from '../assets/planner/hoian.png';
export function tripDuration(trip: Pick<PlannerTrip, 'startDate' | 'endDate'>) {
  const start = parseTripDate(trip.startDate),
    end = parseTripDate(trip.endDate);
  return start && end ? Math.floor((end.getTime() - start.getTime()) / 86400000) + 1 : 0;
}
export function tripStatus(trip: PlannerTrip, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: trip.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const today = ['year', 'month', 'day']
    .map((type) => parts.find((p) => p.type === type)!.value)
    .join('-');
  return trip.endDate < today ? 'Completed' : trip.startDate <= today ? 'Active Trip' : 'Upcoming';
}
export function tripCover(trip: Pick<PlannerTrip, 'title' | 'destination'>, index = 0) {
  const text = (trip.title + ' ' + trip.destination)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return /ha long|halong/.test(text)
    ? halong
    : /da nang|danang/.test(text)
      ? danang
      : /hoi an/.test(text)
        ? hoian
        : [danang, halong, hoian][index % 3];
}
export function tripDates(trip: Pick<PlannerTrip, 'startDate' | 'endDate'>) {
  const format = (value: string) => {
    const date = parseTripDate(value);
    return date
      ? new Intl.DateTimeFormat('en', { month: 'short', day: '2-digit', timeZone: 'UTC' }).format(
          date,
        )
      : 'Date unavailable';
  };
  return `${format(trip.startDate)} – ${format(trip.endDate)}, ${trip.endDate.slice(0, 4)} · ${tripDuration(trip)} Days`;
}
export function parseBudgetVnd(raw: string | null | undefined): bigint | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  return BigInt(trimmed);
}
export function formatVndAmount(value: bigint): string {
  const abs = value < 0n ? -value : value;
  return `${value < 0n ? '-' : ''}${new Intl.NumberFormat('vi-VN').format(abs)} VND`;
}
export function formatTripBudget(raw: string | null | undefined): string {
  const parsed = parseBudgetVnd(raw);
  return parsed === null ? 'Not set' : formatVndAmount(parsed);
}
