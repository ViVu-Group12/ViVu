import type { Kind } from '../../../api/src/discovery/types';

export type CatalogPlace = {
  id: string;
  kind: Kind;
  name: string;
  region: string;
  address: string;
  lat: number;
  lng: number;
  indicativePrice: string | null;
  rating: number | null;
  photoUrls?: string[];
  menuItems?: { name: string; priceVnd: string | number | null; priceReference?: string }[];
  ingredientKnowledge?: string;
  crossContactKnowledge?: string;
  knownIngredients?: string[];
  knownAllergens?: string[];
  updatedAt: string | null;
  websiteUrl: string | null;
  phone: string | null;
  evidence: { sourceId: string; url: string; observedAt: string | null }[];
};

export function isCatalogPlace(value: unknown): value is CatalogPlace {
  if (!value || typeof value !== 'object') return false;
  const row = value as CatalogPlace;
  return (
    typeof row.id === 'string' &&
    row.id.length > 0 &&
    typeof row.name === 'string' &&
    row.name.length > 0 &&
    ['RESTAURANT', 'FOOD', 'HOTEL', 'DESTINATION'].includes(row.kind) &&
    typeof row.address === 'string' &&
    typeof row.region === 'string' &&
    Number.isFinite(row.lat) &&
    Number.isFinite(row.lng) &&
    Array.isArray(row.evidence)
  );
}

export function isCatalogPhoto(value: string) {
  if (/^\/catalog\/[a-z0-9]+(?:-[a-z0-9]+)*\.jpg$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
