import type { MapsService } from '../maps/maps.service.js';
import { matchesRegion } from './providers.js';
import {
  placeKind,
  placeTypes,
  type PlaceType,
  type Filters,
  type DiscoveryRecord,
} from './types.js';
import { normalize } from './validation.js';

const kindQueries = {
  RESTAURANT: 'nhà hàng',
  HOTEL: 'khách sạn',
  DESTINATION: 'điểm tham quan',
  FOOD: 'đặc sản',
};
const categories = new Map<string, PlaceType>([
  ...placeTypes.map((type) => [type, type] as const),
  ['lodging', 'hotel'],
  ['coffee_shop', 'cafe'],
  ['tourist_destination', 'tourist_attraction'],
]);

// Normalize public listing variants before exclusions so a live alias cannot bypass them.
export function placeIdentity(record: DiscoveryRecord) {
  const area = normalize(record.region);
  let name = normalize(record.name);
  if (area && name.endsWith(' ' + area)) name = name.slice(0, -area.length - 1);
  if (
    area === 'da nang' &&
    normalize(record.address ?? '').includes('vo nguyen giap') &&
    ['quan be man hai san tuoi song', 'hai san be man', 'be man'].includes(name)
  )
    name = 'hai san be man';
  return name + '::' + area;
}

export async function goongPlaces(
  maps: MapsService,
  filters: Filters,
  catalog: DiscoveryRecord[],
  warnings: string[],
) {
  const region = filters.region;
  const term = filters.terms?.[0];
  if (!region && !term) return [];
  const category = filters.kind
    ? kindQueries[filters.kind]
    : filters.placeTypes?.[0]?.replaceAll('_', ' ');
  const query = [term || category, region].filter(Boolean).join(' ');
  if (query.length < 2 || query.length > 120 || /[\\@]|https?:|\b\d{8,}\b/i.test(query)) return [];
  const center = region
    ? catalog.find((p) => p.point && matchesRegion(p.region, region))?.point
    : undefined;
  const warn = () =>
    warnings.push('Goong search is partially unavailable. Some places may be missing.');
  try {
    const { items } = await maps.discover(query, center);
    const candidates = items.filter(
      (item) => !region || !item.address || matchesRegion(item.address, region),
    );
    const details = await Promise.allSettled(
      candidates.slice(0, 5).map((item) => maps.detail(item.id)),
    );
    if (details.some((d) => d.status === 'rejected')) warn();
    return details.flatMap((detail, index): DiscoveryRecord[] => {
      if (detail.status !== 'fulfilled') return [];
      const p = detail.value;
      if (!p.address || (region && !matchesRegion(p.address, region))) return [];
      const type = categories.get(p.category) ?? categories.get(candidates[index].category);
      if (!type) return [];
      const area = region || p.address.split(',').at(-1)?.trim();
      if (!area) return [];
      const url = 'https://maps.goong.io/?pid=' + encodeURIComponent(p.id);
      const id = 'goong:' + p.id;
      return [
        {
          id,
          kind: placeKind(type),
          type,
          name: p.name,
          region: area,
          address: p.address,
          point: { lat: p.lat, lng: p.lng },
          mapsUrl: url,
          evidence: [{ sourceId: id, title: 'Goong', url }],
        },
      ];
    });
  } catch {
    warn();
    return [];
  }
}
