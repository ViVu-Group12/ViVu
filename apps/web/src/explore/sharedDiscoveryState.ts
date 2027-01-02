import type {
  Filters,
  Interest,
  Kind,
  PlaceType,
  SearchItem,
} from '../../../api/src/discovery/types';

export const kinds = {
  DESTINATION: ['Destination', 'Điểm tham quan'],
  FOOD: ['Local food', 'Ẩm thực địa phương'],
  RESTAURANT: ['Restaurant', 'Nhà hàng'],
  HOTEL: ['Hotel', 'Khách sạn'],
} as const;

export const allergens = {
  peanut: ['Peanut allergy', 'Dị ứng đậu phộng'],
  shellfish: ['Shellfish allergy', 'Dị ứng động vật có vỏ'],
  seafood: ['Seafood allergy', 'Dị ứng hải sản'],
  milk: ['Milk allergy', 'Dị ứng sữa'],
  gluten: ['Gluten intolerance', 'Không dung nạp gluten'],
  egg: ['Egg allergy', 'Dị ứng trứng'],
  soy: ['Soy allergy', 'Dị ứng đậu nành'],
  sesame: ['Sesame allergy', 'Dị ứng mè'],
} as const;

export type SharedDiscoveryFilters = {
  q: string;
  region: string;
  cuisineRegion: string;
  kinds: Kind[];
  priceLimit: string;
  excludedAllergens: string[];
  placeTypes: PlaceType[];
  interests: Interest[];
  terms: string[];
  preferences: string[];
  requirements: string[];
};

export function emptySharedFilters(): SharedDiscoveryFilters {
  return {
    q: '',
    region: '',
    cuisineRegion: '',
    kinds: [],
    priceLimit: '',
    excludedAllergens: [],
    placeTypes: [],
    interests: [],
    terms: [],
    preferences: [],
    requirements: [],
  };
}

export function hasActiveSharedFilters(filters: SharedDiscoveryFilters): boolean {
  return Boolean(
    filters.q.trim() ||
    filters.region.trim() ||
    filters.cuisineRegion.trim() ||
    filters.kinds.length ||
    filters.priceLimit.trim() ||
    filters.excludedAllergens.length ||
    filters.placeTypes.length ||
    filters.interests.length ||
    filters.terms.length ||
    filters.preferences.length ||
    filters.requirements.length,
  );
}

export function toNaturalFilters(shared: SharedDiscoveryFilters): Filters {
  const region = shared.region.trim() || undefined;
  const cuisineRegion = shared.cuisineRegion.trim() || undefined;
  const trimmedPrice = shared.priceLimit.trim();
  const parsedPrice =
    /^\d+$/.test(trimmedPrice) &&
    Number(trimmedPrice) > 0 &&
    Number.isSafeInteger(Number(trimmedPrice))
      ? Number(trimmedPrice)
      : undefined;
  const queryText = shared.q.trim();
  const terms = shared.terms.length
    ? shared.terms
    : queryText
      ? queryText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 8)
      : undefined;
  return {
    ...(region ? { region } : {}),
    ...(cuisineRegion ? { cuisineRegion } : {}),
    ...(shared.kinds.length === 1 ? { kind: shared.kinds[0] } : {}),
    ...(shared.interests.length ? { interests: shared.interests } : {}),
    ...(shared.placeTypes.length ? { placeTypes: shared.placeTypes } : {}),
    ...(terms?.length ? { terms } : {}),
    ...(shared.preferences.length ? { preferences: shared.preferences } : {}),
    ...(parsedPrice !== undefined ? { priceLimit: parsedPrice } : {}),
    ...(shared.excludedAllergens.length ? { excludedAllergens: shared.excludedAllergens } : {}),
    ...(shared.requirements.length ? { requirements: shared.requirements } : {}),
  };
}

export function fromNaturalFilters(interpreted: Filters): SharedDiscoveryFilters {
  const terms = interpreted.terms ? [...interpreted.terms] : [];
  return {
    q: terms.join(', '),
    region: interpreted.region ?? '',
    cuisineRegion: interpreted.cuisineRegion ?? '',
    kinds: interpreted.kind ? [interpreted.kind] : [],
    priceLimit: interpreted.priceLimit !== undefined ? String(interpreted.priceLimit) : '',
    excludedAllergens: interpreted.excludedAllergens
      ? [...new Set(interpreted.excludedAllergens.map((item) => item.trim()).filter(Boolean))]
      : [],
    placeTypes: interpreted.placeTypes ? [...interpreted.placeTypes] : [],
    interests: interpreted.interests ? [...interpreted.interests] : [],
    terms,
    preferences: interpreted.preferences ? [...interpreted.preferences] : [],
    requirements: interpreted.requirements ? [...interpreted.requirements] : [],
  };
}

function normalizeIdentityPart(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function dedupeSearchItems(items: SearchItem[]): SearchItem[] {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const unique: SearchItem[] = [];
  for (const item of items) {
    if (seenIds.has(item.id)) continue;
    const key = `${normalizeIdentityPart(item.name)}::${normalizeIdentityPart(item.region)}`;
    if (key !== '::' && seenNames.has(key)) continue;
    seenIds.add(item.id);
    if (key !== '::') seenNames.add(key);
    unique.push(item);
  }
  return unique;
}

export function describeActiveFilters(filters: SharedDiscoveryFilters, language = 0): string[] {
  const tx = (en: string, vi: string) => (language ? vi : en);
  const parts: string[] = [];
  if (filters.q.trim()) parts.push(`${tx('Search', 'Từ khóa')}: ${filters.q.trim()}`);
  if (filters.region.trim()) parts.push(`${tx('Region', 'Khu vực')}: ${filters.region.trim()}`);
  if (filters.cuisineRegion.trim())
    parts.push(`${tx('Cuisine', 'Ẩm thực')}: ${filters.cuisineRegion.trim()}`);
  if (filters.kinds.length)
    parts.push(
      `${tx('Type', 'Loại')}: ${filters.kinds.map((kind) => kinds[kind][language]).join(', ')}`,
    );
  if (filters.placeTypes.length)
    parts.push(`${tx('Place types', 'Loại cụ thể')}: ${filters.placeTypes.join(', ')}`);
  if (filters.interests.length)
    parts.push(`${tx('Interests', 'Sở thích')}: ${filters.interests.join(', ')}`);
  if (filters.priceLimit.trim())
    parts.push(`${tx('Max price', 'Giá tối đa')}: ${filters.priceLimit.trim()} VND`);
  if (filters.excludedAllergens.length)
    parts.push(
      `${tx('Excluded allergens', 'Tránh dị ứng')}: ${filters.excludedAllergens.map((key) => (Object.hasOwn(allergens, key) ? allergens[key as keyof typeof allergens][language] : key)).join(', ')}`,
    );
  if (filters.preferences.length)
    parts.push(`${tx('Preferences', 'Ưu tiên')}: ${filters.preferences.join(', ')}`);
  if (filters.requirements.length)
    parts.push(`${tx('Requirements', 'Yêu cầu')}: ${filters.requirements.join(', ')}`);
  return parts;
}

/** Apply the same manual constraints to confirmed records found outside the current page.
 * The keyword is intentionally omitted: Goong can match an alternate spelling. */
export function passesCatalogFilters(
  place: { kind: Kind; region: string; indicativePrice: string | null },
  filters: SharedDiscoveryFilters,
) {
  return (
    !filters.excludedAllergens.length &&
    (!filters.region || filters.region === place.region) &&
    (!filters.kinds.length || filters.kinds.includes(place.kind)) &&
    (!filters.priceLimit ||
      (place.indicativePrice !== null &&
        Number(place.indicativePrice) <= Number(filters.priceLimit)))
  );
}

export function catalogParameters(filters: SharedDiscoveryFilters) {
  const params = new URLSearchParams();
  const keyword = filters.q
    .trim()
    .replace(/,\s*(?:vietnam|việt nam)$/i, '')
    .trim();
  if (keyword) params.set('q', keyword);
  if (filters.kinds.length) params.set('kind', filters.kinds.join(','));
  if (filters.region) params.set('region', filters.region);
  if (filters.priceLimit) params.set('priceLimit', filters.priceLimit);
  if (filters.excludedAllergens.length)
    params.set('excludedAllergens', filters.excludedAllergens.join(','));
  return params;
}
