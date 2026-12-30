import type { TripDraft } from './CreateTripForm';
const key = (userId: string, tripId?: string) =>
  `vivu.trip-draft:${userId}${tripId ? `:${tripId}` : ''}`;
export function readTripDraft(
  userId?: string,
  tripId?: string,
): { draft: TripDraft; version?: number } | null {
  if (!userId) return null;
  try {
    const value = JSON.parse(sessionStorage.getItem(key(userId, tripId)) ?? 'null');
    if (
      !value ||
      !['title', 'destination', 'startDate', 'endDate', 'timezone'].every(
        (k) => typeof value[k] === 'string',
      )
    )
      return null;
    return {
      version: typeof value.version === 'number' ? value.version : undefined,
      draft: {
        title: value.title,
        destination: value.destination,
        startDate: value.startDate,
        endDate: value.endDate,
        timezone: value.timezone,
      },
    };
  } catch {
    return null;
  }
}
export function saveTripDraft(userId: string, draft: TripDraft, tripId?: string, version?: number) {
  sessionStorage.setItem(key(userId, tripId), JSON.stringify({ ...draft, version }));
}
export function clearTripDraft(userId?: string, tripId?: string) {
  if (userId)
    try {
      sessionStorage.removeItem(key(userId, tripId));
    } catch {
      /* Storage may be unavailable. */
    }
}
