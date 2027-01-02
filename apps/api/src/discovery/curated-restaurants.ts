import { existsSync, readFileSync } from 'node:fs';

type Venue = {
  id: string;
  providerId: string;
  locationMatch: 'VENUE' | 'ADDRESS' | 'UNRESOLVED';
  goongId?: string;
  photoUrls: string[];
  menu: { name: string; price_reference?: string }[];
};

type PublicRow = { id: string; provider_id: string; kind: string; provider_override?: boolean };

export function indexRestaurants(venues: Venue[]) {
  const located = venues.filter(
    (v) => v.locationMatch === 'VENUE' || v.locationMatch === 'ADDRESS',
  );
  const identities = located.flatMap((v) =>
    v.locationMatch === 'VENUE' && v.goongId
      ? [{ providerId: v.providerId, id: v.id, goongId: v.goongId }]
      : [],
  );
  const byId = new Map(located.map((v) => [v.id, v]));
  function find(row: PublicRow) {
    if (row.provider_override || row.kind !== 'RESTAURANT') return;
    const venue = byId.get(row.id);
    return venue?.providerId === row.provider_id ? venue : undefined;
  }
  return { identities, find };
}

// The restaurant seed is optional on deployments preceding issue #119.
const file = new URL('../../scripts/hanoi-restaurants.json', import.meta.url);
export const curated = indexRestaurants(
  existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [],
);

export function restaurantExtras(row: PublicRow) {
  const venue = curated.find(row);
  if (!venue) return {};
  return {
    photoUrls: venue.photoUrls.filter((url) =>
      /^\/catalog\/[a-z0-9]+(?:-[a-z0-9]+)*\.jpg$/.test(url),
    ),
    menuItems: venue.menu.map((item) => {
      const price = item.price_reference?.trim();
      if (price && /^\d{1,3}(?:\.\d{3})*đ$/.test(price)) {
        return { name: item.name, priceVnd: Number(price.replace(/\D/g, '')) };
      }
      return { name: item.name, priceVnd: null, priceReference: price || undefined };
    }),
  };
}
