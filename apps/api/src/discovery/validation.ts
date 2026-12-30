import {
  clarificationFields,
  clearableFilters,
  interestTypes,
  intents,
  kinds,
  placeTypes,
  type Filters,
  type Interest,
  type Interpretation,
  type SearchRequest,
} from './types.js';

export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Expected object');
  return value as Record<string, unknown>;
}

function closed(value: unknown, keys: readonly string[]) {
  const fields = object(value);
  if (Object.keys(fields).some((key) => !keys.includes(key))) throw new Error('Unexpected field');
  return fields;
}

export function cleanText(value: unknown, limit: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
    throw new Error('Invalid text');
  }
  return value.trim();
}

function optional<T>(value: unknown, parse: (input: unknown) => T) {
  return value === undefined || value === null ? undefined : parse(value);
}

function list<T>(value: unknown, parse: (input: unknown) => T, max = 8) {
  if (!Array.isArray(value) || value.length > max) throw new Error('Invalid list');
  return [...new Set(value.map(parse))];
}

function choice<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) throw new Error('Invalid choice');
  return value as T;
}

export function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const allergenAliases = new Map(
  Object.entries({
    'hat cay': 'tree nut',
    'tree nuts': 'tree nut',
    'tree nut': 'tree nut',
    'hanh nhan': 'almond',
    almonds: 'almond',
    'hat dieu': 'cashew',
    cashews: 'cashew',
    'oc cho': 'walnut',
    walnuts: 'walnut',
    'giap xac': 'crustacean',
    'dong vat giap xac': 'crustacean',
    crustaceans: 'crustacean',
    'dong vat than mem': 'mollusc',
    'nhuyen the': 'mollusc',
    molluscs: 'mollusc',
    mollusks: 'mollusc',
    mollusk: 'mollusc',
    muc: 'mollusc',
    squid: 'mollusc',
    hau: 'mollusc',
    oyster: 'mollusc',
    clams: 'mollusc',
    'dau phu': 'soy',
    'dau tuong': 'soy',
    soya: 'soy',
    tofu: 'soy',
    dairy: 'milk',
    'bot mi': 'wheat',
    'sua bo': 'milk',
    'hat me': 'sesame',
    'hat vung': 'sesame',
    tep: 'shrimp',
    ghe: 'crab',
    tom: 'shrimp',
    shrimp: 'shrimp',
    prawn: 'shrimp',
    prawns: 'shrimp',
    cua: 'crab',
    crab: 'crab',
    'hai san': 'seafood',
    seafood: 'seafood',
    'dong vat co vo': 'shellfish',
    shellfish: 'shellfish',
    ca: 'fish',
    fish: 'fish',
    lac: 'peanut',
    'dau phong': 'peanut',
    peanut: 'peanut',
    peanuts: 'peanut',
    trung: 'egg',
    egg: 'egg',
    eggs: 'egg',
    sua: 'milk',
    milk: 'milk',
    'dau nanh': 'soy',
    soy: 'soy',
    'lua mi': 'wheat',
    wheat: 'wheat',
    me: 'sesame',
    vung: 'sesame',
    sesame: 'sesame',
  }),
);

const groups: Record<string, string[]> = {
  shellfish: ['shrimp', 'crab', 'mollusc', 'crustacean'],
  seafood: ['shrimp', 'crab', 'fish', 'mollusc', 'crustacean', 'shellfish'],
  crustacean: ['shrimp', 'crab'],
  'tree nut': ['almond', 'cashew', 'walnut'],
  gluten: ['wheat'],
};
export function allergyConflict(known: string, exclusion: string) {
  const requested = canonicalAllergen(exclusion);
  return (
    requested === known || (Object.hasOwn(groups, requested) && groups[requested].includes(known))
  );
}

export function canonicalAllergen(value: string) {
  return allergenAliases.get(normalize(value)) ?? value.trim().toLowerCase();
}

export function filters(value: unknown): Filters {
  const f = closed(value, [
    'region',
    'cuisineRegion',
    'kind',
    'interests',
    'placeTypes',
    'terms',
    'preferences',
    'priceLimit',
    'excludedAllergens',
    'requirements',
  ]);
  const strings = (v: unknown) => list(v, (s) => cleanText(s, 100));
  return {
    region: optional(f.region, (v) => cleanText(v, 100)),
    cuisineRegion: optional(f.cuisineRegion, (v) => cleanText(v, 100)),
    kind: optional(f.kind, (v) => choice(v, kinds)),
    interests: optional(f.interests, (v) =>
      list(v, (i) => choice(i, Object.keys(interestTypes) as Interest[]), 4),
    ),
    placeTypes: optional(f.placeTypes, (v) => list(v, (i) => choice(i, placeTypes))),
    terms: optional(f.terms, strings),
    preferences: optional(f.preferences, strings),
    excludedAllergens: optional(f.excludedAllergens, (v) => [
      ...new Set(strings(v).map(canonicalAllergen)),
    ]),
    requirements: optional(f.requirements, strings),
    priceLimit: optional(f.priceLimit, (v) => {
      if (typeof v !== 'number' || !Number.isSafeInteger(v) || v <= 0)
        throw new Error('Invalid VND limit');
      return v;
    }),
  };
}

export function parseRequest(value: unknown): SearchRequest {
  const r = closed(value, [
    'mode',
    'query',
    'previousQuery',
    'anchor',
    'confirmedFilters',
    'referencePlaceId',
  ]);
  const mode = choice(r.mode ?? 'natural', ['natural', 'manual']);
  const query = optional(r.query, (v) => cleanText(v, 500));
  if (mode === 'natural' && !query) throw new Error('A discovery query is required');
  return {
    mode,
    query,
    previousQuery: optional(r.previousQuery, (v) => cleanText(v, 500)),
    anchor: optional(r.anchor, (v) => cleanText(v, 100)),
    referencePlaceId: optional(r.referencePlaceId, (v) => cleanText(v, 100)),
    confirmedFilters: optional(r.confirmedFilters, filters),
  };
}

export function parseInterpretation(value: unknown): Interpretation {
  const r = closed(value, [
    'intent',
    'filters',
    'clarification',
    'topic',
    'firstTool',
    'lookupWhen',
    'clearFilters',
    'separateInterests',
  ]);
  return {
    intent: choice(r.intent, intents),
    filters: filters(r.filters),
    clarification: optional(r.clarification, (v) => choice(v, clarificationFields)),
    topic: optional(r.topic, (v) => cleanText(v, 140)),
    firstTool: optional(r.firstTool, (v) => choice(v, ['knowledge', 'places'])),
    lookupWhen: optional(r.lookupWhen, (v) => choice(v, ['always', 'if_empty'])),
    clearFilters: optional(r.clearFilters, (v) => list(v, (key) => choice(key, clearableFilters))),
    separateInterests: optional(r.separateInterests, (v) => {
      if (typeof v !== 'boolean') throw new Error('Invalid grouping');
      return v;
    }),
  };
}

export function httpUrl(value: unknown) {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password)
      return url.href;
  } catch {
    return undefined;
  }
  return undefined;
}
