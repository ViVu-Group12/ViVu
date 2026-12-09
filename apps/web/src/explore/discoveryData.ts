import danangPhoto from '../assets/planner/danang.png';
import halongPhoto from '../assets/planner/halong.png';
import hoianPhoto from '../assets/planner/hoian.png';
import { formatVnd } from '../sprint3/api';
import type { MenuItem } from '../sprint3/types';
import type { Language } from '../i18n/useI18n';
import {
  exploreAllergenTranslations,
  exploreKindTranslations,
  exploreTranslations,
  t,
  tx,
} from '../i18n/sprint3Translations';

export type DiscoveryKindCode = 'DESTINATION' | 'FOOD' | 'RESTAURANT' | 'HOTEL';

export type AllergenCode =
  'peanut' | 'shellfish' | 'seafood' | 'milk' | 'gluten' | 'egg' | 'soy' | 'sesame';

export type KnowledgeLevel = 'KNOWN' | 'PARTIAL' | 'UNKNOWN';
export type CrossContactLevel = 'KNOWN' | 'UNKNOWN';

export type DiscoveryRecordItem = {
  id: string;
  kind: DiscoveryKindCode;
  name: string;
  region: string;
  address: string;
  description: string;
  lat: number;
  lng: number;
  indicativePrice: string;
  indicativeNightlyPriceVnd?: number;
  menuItems?: MenuItem[];
  photoUrls?: string[];
  websiteUrl?: string;
  phone?: string;
  ingredientKnowledge: KnowledgeLevel;
  crossContactKnowledge: CrossContactLevel;
  knownIngredients?: string[];
  knownAllergens?: string[];
  provenanceKind: 'SOURCE_CURATED' | 'PROVIDER_SUBMITTED';
  sourceName: string;
  updatedAt: string | null;
};

export type FilterOption<T extends string> = {
  code: T;
  label: string;
};

// Canonical Vietnamese labels mapped 1-to-1 to backend filter codes.
export const PLACE_KIND_OPTIONS: FilterOption<DiscoveryKindCode>[] = [
  { code: 'DESTINATION', label: 'Điểm tham quan' },
  { code: 'FOOD', label: 'Ẩm thực địa phương' },
  { code: 'RESTAURANT', label: 'Nhà hàng' },
  { code: 'HOTEL', label: 'Khách sạn' },
];

export const ALLERGEN_OPTIONS: FilterOption<AllergenCode>[] = [
  { code: 'peanut', label: 'Dị ứng đậu phộng' },
  { code: 'shellfish', label: 'Dị ứng động vật có vỏ' },
  { code: 'seafood', label: 'Dị ứng hải sản' },
  { code: 'milk', label: 'Dị ứng sữa' },
  { code: 'gluten', label: 'Bất dung nạp gluten' },
  { code: 'egg', label: 'Dị ứng trứng' },
  { code: 'soy', label: 'Dị ứng đậu nành' },
  { code: 'sesame', label: 'Dị ứng mè' },
];

const KIND_LABELS: Record<DiscoveryKindCode, string> = Object.fromEntries(
  PLACE_KIND_OPTIONS.map((item) => [item.code, item.label]),
) as Record<DiscoveryKindCode, string>;

const ALLERGEN_LABELS: Record<AllergenCode, string> = Object.fromEntries(
  ALLERGEN_OPTIONS.map((item) => [item.code, item.label]),
) as Record<AllergenCode, string>;

export function getKindLabel(code: DiscoveryKindCode, language: Language = 'vi'): string {
  const entry = exploreKindTranslations[code];
  return entry ? t(language, entry) : (KIND_LABELS[code] ?? code);
}

export function getAllergenLabel(code: AllergenCode, language: Language = 'vi'): string {
  const entry = exploreAllergenTranslations[code];
  return entry ? t(language, entry) : (ALLERGEN_LABELS[code] ?? code);
}

export type ExploreFilterState = {
  kinds: DiscoveryKindCode[];
  excludedAllergens: AllergenCode[];
  keyword: string;
};

export const EMPTY_EXPLORE_FILTERS: ExploreFilterState = {
  kinds: [],
  excludedAllergens: [],
  keyword: '',
};

export function hasActiveFilters(filters: ExploreFilterState): boolean {
  return (
    filters.kinds.length > 0 ||
    filters.excludedAllergens.length > 0 ||
    filters.keyword.trim().length > 0
  );
}

function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

const NL_KIND_PATTERNS: [DiscoveryKindCode, RegExp][] = [
  ['HOTEL', /\b(?:khach san|hotel|resort|luu tru|nghi duong)\b/],
  ['RESTAURANT', /\b(?:nha hang|quan an|restaurant|eatery|com|hai san)\b/],
  ['FOOD', /\b(?:am thuc|mon ngon|dac san|mi quang|cao lau|pho|bun|food|noodles?)\b/],
  ['DESTINATION', /\b(?:diem tham quan|du lich|ban dao|vinh|bien|chua|destination|landmark)\b/],
];

const NL_ALLERGEN_PATTERNS: [AllergenCode, RegExp][] = [
  ['peanut', /\b(?:dau phong|lac|peanuts?)\b/],
  ['shellfish', /\b(?:dong vat co vo|shellfish|tom|cua|so|oc)\b/],
  ['seafood', /\b(?:hai san|seafood|ca bien)\b/],
  ['milk', /\b(?:sua|bo sua|milk|dairy|lactose)\b/],
  ['gluten', /\b(?:gluten|lua mi|wheat|bot mi)\b/],
  ['egg', /\b(?:trung|eggs?)\b/],
  ['soy', /\b(?:dau nanh|nuoc tuong|soy)\b/],
  ['sesame', /\b(?:me|vung|sesame)\b/],
];

const REGION_HINTS = ['da nang', 'hoi an', 'hue', 'ha long', 'ha noi'];

export type InferredQueryFilters = {
  rawQuery: string;
  kinds: DiscoveryKindCode[];
  excludedAllergens: AllergenCode[];
  keyword: string;
};

export function interpretDiscoveryQuery(rawQuery: string): InferredQueryFilters {
  const normalized = normalizeVietnamese(rawQuery.trim());
  const kinds = NL_KIND_PATTERNS.filter(([, pattern]) => pattern.test(normalized)).map(
    ([code]) => code,
  );
  const excludedAllergens = NL_ALLERGEN_PATTERNS.filter(([, pattern]) =>
    pattern.test(normalized),
  ).map(([code]) => code);
  const matchedRegion = REGION_HINTS.find((hint) => normalized.includes(hint)) ?? '';
  return {
    rawQuery: rawQuery.trim(),
    kinds,
    excludedAllergens,
    keyword: matchedRegion,
  };
}

function matchesAllergenExclusion(
  recordAllergens: string[] | undefined,
  excluded: AllergenCode,
): boolean {
  if (!recordAllergens?.length) return false;
  return recordAllergens.some((knownRaw) => {
    const known = knownRaw.toLowerCase();
    if (known === excluded) return true;
    if (excluded === 'shellfish' && ['shrimp', 'crab', 'shellfish'].includes(known)) return true;
    if (
      excluded === 'seafood' &&
      ['shrimp', 'crab', 'fish', 'seafood', 'shellfish'].includes(known)
    )
      return true;
    if (excluded === 'gluten' && ['wheat', 'gluten'].includes(known)) return true;
    if (excluded === 'milk' && ['milk', 'dairy'].includes(known)) return true;
    return false;
  });
}

export function filterDiscoveryRecords(
  records: DiscoveryRecordItem[],
  filters: ExploreFilterState,
): DiscoveryRecordItem[] {
  const needle = normalizeVietnamese(filters.keyword.trim());
  return records.filter((record) => {
    if (filters.kinds.length > 0 && !filters.kinds.includes(record.kind)) return false;
    if (
      filters.excludedAllergens.some((allergen) =>
        matchesAllergenExclusion(record.knownAllergens, allergen),
      )
    ) {
      return false;
    }
    if (needle) {
      const haystack = normalizeVietnamese(
        `${record.name} ${record.region} ${record.address} ${record.description}`,
      );
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export function formatRecordPrice(
  record: DiscoveryRecordItem,
  language: Language = 'vi',
): string {
  if (record.kind === 'HOTEL' && typeof record.indicativeNightlyPriceVnd === 'number') {
    return tx(
      language,
      `From ${formatVnd(record.indicativeNightlyPriceVnd)} / night`,
      `Từ ${formatVnd(record.indicativeNightlyPriceVnd)} / đêm`,
    );
  }
  return record.indicativePrice || t(language, exploreTranslations.unknownInfo);
}

export function formatIngredientSummary(
  record: DiscoveryRecordItem,
  language: Language = 'vi',
): string {
  if (record.ingredientKnowledge === 'UNKNOWN' || !record.knownIngredients?.length) {
    return t(language, exploreTranslations.unknownInfo);
  }
  const base = record.knownIngredients.join(', ');
  return record.ingredientKnowledge === 'PARTIAL'
    ? `${base} (${t(language, exploreTranslations.partialIngredientNote)})`
    : base;
}

export function formatCrossContactSummary(
  record: DiscoveryRecordItem,
  language: Language = 'vi',
): string {
  if (record.crossContactKnowledge === 'UNKNOWN') {
    return t(language, exploreTranslations.unknownInfo);
  }
  return t(language, exploreTranslations.crossContactKnownNote);
}

export const EXPLORE_FIXTURE_RECORDS: DiscoveryRecordItem[] = [
  {
    id: 'rec-hoian-com-nha',
    kind: 'RESTAURANT',
    name: 'Quán Cơm Nhà Hội An',
    region: 'Hội An',
    address: '45 Trần Phú, Hội An, Quảng Nam',
    description:
      'Quán cơm gia đình miền Trung với thực đơn niêm yết giá rõ ràng, có thể gọi trực tiếp để hỏi nguyên liệu.',
    lat: 15.8772,
    lng: 108.3278,
    indicativePrice: '80.000 – 150.000 VND',
    menuItems: [
      { name: 'Cơm gà Hội An', priceVnd: 65000 },
      { name: 'Cao lầu truyền thống', priceVnd: 55000 },
      { name: 'Canh rau tập tàng', priceVnd: 45000 },
    ],
    photoUrls: [hoianPhoto],
    websiteUrl: 'https://comnhahoian.example.com',
    phone: '+84 235 386 1234',
    ingredientKnowledge: 'PARTIAL',
    crossContactKnowledge: 'UNKNOWN',
    knownIngredients: ['gạo', 'thịt gà', 'rau sống', 'nước mắm'],
    knownAllergens: ['soy'],
    provenanceKind: 'PROVIDER_SUBMITTED',
    sourceName: 'Hồ sơ nhà cung cấp đã duyệt',
    updatedAt: '2026-12-02T09:00:00Z',
  },
  {
    id: 'rec-danang-be-man',
    kind: 'RESTAURANT',
    name: 'Hải Sản Bé Mặn Đà Nẵng',
    region: 'Đà Nẵng',
    address: 'Lô 8 Võ Nguyên Giáp, Sơn Trà, Đà Nẵng',
    description:
      'Quán hải sản ven biển phục vụ món tươi sống theo mùa dọc tuyến đường Võ Nguyên Giáp.',
    lat: 16.0684,
    lng: 108.2468,
    indicativePrice: 'Theo thời giá (liên hệ quán)',
    menuItems: [
      { name: 'Tôm sú hấp bia', priceVnd: 280000 },
      { name: 'Nghêu hấp sả', priceVnd: 95000 },
    ],
    photoUrls: [danangPhoto],
    phone: '+84 236 393 7777',
    ingredientKnowledge: 'KNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownIngredients: ['tôm', 'cua', 'nghêu', 'cá biển'],
    knownAllergens: ['shrimp', 'crab', 'shellfish', 'seafood'],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Cổng thông tin Du lịch Đà Nẵng',
    updatedAt: '2026-12-01T10:30:00Z',
  },
  {
    id: 'rec-danang-mi-quang',
    kind: 'FOOD',
    name: 'Mì Quảng Bà Mua',
    region: 'Đà Nẵng',
    address: '19 Trần Bình Trọng, Hải Châu, Đà Nẵng',
    description:
      'Đặc sản mì Quảng truyền thống với nước dùng đậm đà, ăn kèm bánh tráng mè và đậu phộng rang.',
    lat: 16.0678,
    lng: 108.2208,
    indicativePrice: '45.000 – 70.000 VND',
    menuItems: [
      { name: 'Mì Quảng gà ta', priceVnd: 50000 },
      { name: 'Mì Quảng tôm thịt', priceVnd: 55000 },
    ],
    photoUrls: [danangPhoto],
    phone: '+84 236 382 1234',
    ingredientKnowledge: 'KNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownIngredients: ['bánh mì Quảng (bột gạo)', 'đậu phộng rang', 'bánh tráng mè', 'tôm'],
    knownAllergens: ['peanut', 'sesame', 'shrimp'],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Danh mục Ẩm thực địa phương',
    updatedAt: '2026-11-28T08:00:00Z',
  },
  {
    id: 'rec-danang-sala-hotel',
    kind: 'HOTEL',
    name: 'Sala Danang Beach Hotel',
    region: 'Đà Nẵng',
    address: '36–38 Lâm Hoành, Sơn Trà, Đà Nẵng',
    description:
      'Khách sạn gần bãi biển Mỹ Khê, hỗ trợ thông tin liên hệ trực tiếp qua website và điện thoại (không đặt phòng nội bộ).',
    lat: 16.0597,
    lng: 108.2453,
    indicativePrice: 'Từ 1.450.000 VND / đêm',
    indicativeNightlyPriceVnd: 1450000,
    photoUrls: [danangPhoto],
    websiteUrl: 'https://saladanangbeach.example.com',
    phone: '+84 236 365 8555',
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownAllergens: [],
    provenanceKind: 'PROVIDER_SUBMITTED',
    sourceName: 'Hồ sơ khách sạn chính thức',
    updatedAt: '2026-12-03T07:15:00Z',
  },
  {
    id: 'rec-danang-son-tra',
    kind: 'DESTINATION',
    name: 'Bán đảo Sơn Trà',
    region: 'Đà Nẵng',
    address: 'Phường Thọ Quang, Sơn Trà, Đà Nẵng',
    description:
      'Khu bảo tồn thiên nhiên ven biển với cung đường ngắm toàn cảnh vịnh Đà Nẵng và rừng nguyên sinh.',
    lat: 16.1225,
    lng: 108.2827,
    indicativePrice: 'Miễn phí tham quan',
    photoUrls: [danangPhoto],
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownAllergens: [],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Danh mục Di sản & Thiên nhiên',
    updatedAt: null,
  },
  {
    id: 'rec-halong-bay',
    kind: 'DESTINATION',
    name: 'Vịnh Hạ Long',
    region: 'Hạ Long',
    address: 'Thành phố Hạ Long, Quảng Ninh',
    description:
      'Di sản thiên nhiên thế giới với hàng nghìn đảo đá vôi và tuyến tham quan vịnh trong ngày.',
    lat: 20.9101,
    lng: 107.1839,
    indicativePrice: '290.000 VND (vé tham quan tham khảo)',
    photoUrls: [halongPhoto],
    websiteUrl: 'https://halongbay.example.com',
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownAllergens: [],
    provenanceKind: 'SOURCE_CURATED',
    sourceName: 'Ban Quản lý Vịnh Hạ Long',
    updatedAt: '2026-11-30T06:00:00Z',
  },
];
