import { isCatalogPlace, type CatalogPlace } from '../explore/catalogPlace';
export type PlaceSuggestion = {
  catalog?: CatalogPlace;
  id: string;
  name: string;
  address: string;
  category: string;
};
export type SelectedPlace = PlaceSuggestion & { lat: number; lng: number; source: 'Goong' };
export const categories = [
  ['attractions', 'Destination', 'DESTINATION'],
  ['local-food', 'Local food', 'FOOD'],
  ['restaurants', 'Restaurant', 'RESTAURANT'],
  ['hotels', 'Hotel', 'HOTEL'],
] as const;
export type PlaceCategory = 'all' | (typeof categories)[number][0];

function suggestion(value: unknown): value is PlaceSuggestion {
  if (!value || typeof value !== 'object') return false;
  const row = value as PlaceSuggestion;
  return (
    typeof row.id === 'string' &&
    row.id.length > 0 &&
    row.id.length <= 1024 &&
    typeof row.name === 'string' &&
    row.name.length > 0 &&
    typeof row.address === 'string' &&
    typeof row.category === 'string' &&
    (row.catalog === undefined || isCatalogPlace(row.catalog))
  );
}
async function request(path: string, signal: AbortSignal) {
  const response = await fetch(`/api/v1/maps/places${path}`, {
    signal,
    credentials: 'same-origin',
  });
  if (!response.ok) {
    if (response.status === 401)
      throw new Error('Sign in to search places. Your session may have expired.');
    if (response.status === 503)
      throw new Error('Place search is temporarily unavailable. Please try again later.');
    if (response.status === 429)
      throw new Error('Place search limit reached. Please try again shortly.');
    throw new Error('Place search is unavailable. Please try again.');
  }
  return response.json();
}
export async function searchPlaces(
  query: string,
  category: PlaceCategory,
  center: { lat: number; lng: number },
  signal: AbortSignal,
  explore = false,
): Promise<PlaceSuggestion[]> {
  const params = new URLSearchParams({
    q: query.trim(),
    category,
    lat: String(center.lat),
    lng: String(center.lng),
  });
  if (explore) params.set('explore', 'true');
  const data = await request(`?${params}`, signal);
  if (!Array.isArray(data?.items))
    throw new Error('Place search is unavailable. Please try again.');
  return (data.items as unknown[]).filter(suggestion).slice(0, 5);
}
export async function placeDetail(id: string, signal: AbortSignal): Promise<SelectedPlace> {
  const data = await request(`/${encodeURIComponent(id)}`, signal);
  const detail = data as Partial<SelectedPlace> | null;
  if (
    !suggestion(data) ||
    !detail ||
    data.id !== id ||
    detail.source !== 'Goong' ||
    typeof detail.lat !== 'number' ||
    typeof detail.lng !== 'number' ||
    !Number.isFinite(detail.lat) ||
    !Number.isFinite(detail.lng) ||
    Math.abs(detail.lat) > 90 ||
    Math.abs(detail.lng) > 180
  )
    throw new Error('Place details are unavailable. Please try again.');
  return detail as SelectedPlace;
}
