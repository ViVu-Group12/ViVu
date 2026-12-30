import { readFileSync } from 'node:fs';
import collector from '../../scripts/collect-pois.cjs';
import { fold } from '../discovery/discovery-validation.js';

type CatalogSeedPlace = {
  id: string;
  providerId: string;
  name: string;
  region: string;
  address: string;
  lat: number;
  lng: number;
  indicativePrice: string | null;
  sourceUrl: string;
  kind: 'DESTINATION' | 'FOOD' | 'RESTAURANT' | 'HOTEL';
  fetchedAt: string;
  updatedAt: string | null;
};
const catalogSeed = JSON.parse(
  readFileSync(new URL('../../scripts/catalog-places.json', import.meta.url), 'utf8'),
) as CatalogSeedPlace[];

const categories: Record<'RESTAURANT' | 'HOTEL' | 'DESTINATION' | 'FOOD', string> = {
  RESTAURANT: 'restaurants',
  HOTEL: 'hotels',
  DESTINATION: 'attractions',
  FOOD: 'local-food',
};

type PublishedPoi = ReturnType<typeof collector.published>[number];
type Curated = {
  id: string;
  kind: 'RESTAURANT' | 'HOTEL' | 'DESTINATION' | 'FOOD';
  name: string;
  address: string;
  region: string;
  lat: number;
  lng: number;
  sourceUrl: string;
  checkedAt: string;
  aliases: string[];
  menu: PublishedPoi['menu'];
  menuAllergy?: PublishedPoi['menuAllergy'];
  priceLabel?: string | null;
  photo?: PublishedPoi['photo'];
};

const catalogCurated: Curated[] = catalogSeed.map((place) => ({
  id: place.providerId,
  kind: place.kind,
  name: place.name,
  address: place.address,
  region: place.region,
  lat: place.lat,
  lng: place.lng,
  sourceUrl: place.sourceUrl,
  checkedAt: (place.updatedAt ?? place.fetchedAt).slice(0, 10),
  aliases: [place.id],
  menu: [],
  priceLabel:
    place.indicativePrice !== null
      ? `${new Intl.NumberFormat('vi-VN').format(Number(place.indicativePrice))} VND`
      : null,
}));

const places: Curated[] = [...collector.published(), ...catalogCurated];
const byId = new Map(places.map((p) => [p.id, p]));
for (const place of places) for (const alias of place.aliases) byId.set(alias, place);

function suggestion(p: Curated) {
  return { id: p.id, name: p.name, address: p.address, category: categories[p.kind] };
}

export function curatedDetail(id: string) {
  const p = byId.get(id);
  if (!p) return;
  return {
    ...suggestion(p),
    id,
    source: 'ViVu' as const,
    lat: p.lat,
    lng: p.lng,
    sourceUrl: p.sourceUrl,
    checkedAt: p.checkedAt,
    ...(p.menuAllergy ? { menuAllergy: p.menuAllergy } : {}),
    ...(p.menu.length ? { menu: p.menu } : {}),
    ...(p.priceLabel ? { priceLabel: p.priceLabel } : {}),
    ...(p.photo ? { photo: p.photo } : {}),
  };
}

type Suggestion = ReturnType<typeof suggestion>;
export function curatedSearch(
  q: string,
  category: string,
  lat: number,
  lng: number,
  live: Suggestion[],
) {
  const terms = fold(q)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const distance = (p: Curated) =>
    111 * Math.hypot(p.lat - lat, (p.lng - lng) * Math.cos((lat * Math.PI) / 180));
  const local = places
    .filter((p) => {
      if (category !== 'all' && (categories[p.kind] !== category || distance(p) > 10)) return false;
      const text = fold([p.name, p.address, p.region].join(' '));
      return (terms.length > 0 || !q) && terms.every((t) => text.includes(t));
    })
    .sort((a, b) => distance(a) - distance(b));
  const matches = new Map(local.map((p) => [p.id, suggestion(p)]));
  for (const item of live) {
    const p = byId.get(item.id);
    if (p && (category === 'all' || (categories[p.kind] === category && distance(p) <= 10)))
      matches.set(p.id, suggestion(p));
  }
  const curated = matches.size > 0 || live.length === 0;
  for (const item of live) if (!byId.has(item.id)) matches.set(item.id, item);
  return { items: [...matches.values()].slice(0, 5), source: curated ? 'ViVu' : 'Goong' };
}
