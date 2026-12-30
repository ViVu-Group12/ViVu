export const interestTypes = {
  FOOD: ['restaurant', 'market', 'bakery', 'cafe'],
  CULTURE: ['historical_landmark', 'museum', 'cultural_center', 'tourist_attraction'],
  SCENERY: ['observation_deck', 'park', 'beach', 'historical_landmark', 'cafe'],
  RELAXATION: ['park', 'garden', 'cafe', 'beach'],
  OUTDOORS: ['park', 'beach', 'national_park', 'hiking_area'],
  FAMILY: ['park', 'museum', 'aquarium', 'zoo'],
  SHOPPING: ['market', 'shopping_mall'],
  NIGHTLIFE: ['bar', 'night_club', 'live_music_venue'],
  STAY: ['hotel', 'guest_house', 'hostel'],
} as const;

export const kinds = ['DESTINATION', 'FOOD', 'RESTAURANT', 'HOTEL'] as const;
export type Kind = (typeof kinds)[number];
export type Interest = keyof typeof interestTypes;
export type PlaceType = (typeof interestTypes)[Interest][number];
export const placeTypes = [...new Set(Object.values(interestTypes).flat())];

export function placeKind(type?: PlaceType): Kind {
  if (type && (interestTypes.STAY as readonly PlaceType[]).includes(type)) return 'HOTEL';
  if (type && ['restaurant', 'cafe', 'bakery'].includes(type)) return 'RESTAURANT';
  return 'DESTINATION';
}

export type Filters = {
  region?: string;
  cuisineRegion?: string;
  kind?: Kind;
  interests?: Interest[];
  placeTypes?: PlaceType[];
  terms?: string[];
  preferences?: string[];
  priceLimit?: number;
  excludedAllergens?: string[];
  requirements?: string[];
};

export type Evidence = { sourceId: string; url: string; title: string };
export type Point = { lat: number; lng: number };
export type MenuAllergy = {
  knownAllergens: string[];
  possibleAllergens: string[];
  ingredientKnowledge: 'PARTIAL' | 'UNKNOWN';
  crossContactKnowledge: 'UNKNOWN';
  evidence: {
    dishIndex: number;
    dish: string;
    field: 'name' | 'description';
    excerpt: string;
    allergen: string;
    confidence: 'DIRECT' | 'REVIEW' | 'REVIEWED';
  }[];
};
export type DiscoveryRecord = {
  menuAllergy?: MenuAllergy;
  id: string;
  kind: Kind;
  name: string;
  region: string;
  type?: PlaceType;
  providerTypes?: PlaceType[];
  evidence: Evidence[];
  point?: Point;
  address?: string;
  mapsUrl?: string;
  provider?: 'GOOGLE';
  cuisines?: string[];
  terms?: string[];
  knownAllergens?: string[];
  ingredientKnowledge?: 'PARTIAL' | 'UNKNOWN';
  crossContactKnowledge?: 'UNKNOWN';
  priceVnd?: number;
};

export type Knowledge = Evidence & { excerpt: string };
export const intents = ['discover', 'knowledge', 'greeting', 'directions', 'outside'] as const;
export const clarificationFields = ['region', 'allergen', 'place', 'intent'] as const;
export const clearableFilters = [
  'region',
  'cuisineRegion',
  'kind',
  'interests',
  'terms',
  'placeTypes',
  'preferences',
  'priceLimit',
] as const;
export type Clarification = (typeof clarificationFields)[number];
export type Interpretation = {
  intent: (typeof intents)[number];
  filters: Filters;
  clarification?: Clarification;
  topic?: string;
  firstTool?: 'knowledge' | 'places';
  lookupWhen?: 'always' | 'if_empty';
  clearFilters?: (typeof clearableFilters)[number][];
  separateInterests?: boolean;
};

export type SearchRequest = {
  mode: 'natural' | 'manual';
  query?: string;
  previousQuery?: string;
  confirmedFilters?: Filters;
  anchor?: string;
  referencePlaceId?: string;
};
export type SearchItem = Omit<DiscoveryRecord, 'providerTypes'> & {
  match: 'MATCH' | 'UNVERIFIED';
  unknown: string[];
};
export type Block =
  | { type: 'answer'; text: string }
  | { type: 'sources'; items: Knowledge[] }
  | { type: 'places'; interest?: Interest; ids: string[] }
  | { type: 'question'; text: string; field: Clarification }
  | { type: 'notice'; text: string };
export type SearchResult = {
  status: 'results' | 'information' | 'clarification' | 'no_matches' | 'unverified' | 'unavailable';
  interpretedFilters: Filters;
  requiresClarification: boolean;
  clarificationQuestion: string | null;
  items: SearchItem[];
  warnings: string[];
  blocks: Block[];
};
