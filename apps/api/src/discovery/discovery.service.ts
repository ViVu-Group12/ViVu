import { Injectable } from '@nestjs/common';
import { catalog, specialtyNotes } from './catalog.js';
import { DiscoveryProviders, mapsLink, matchesRegion } from './providers.js';
import {
  interestTypes,
  type Block,
  type Clarification,
  type DiscoveryRecord,
  type Filters,
  type Interest,
  type Interpretation,
  type PlaceType,
  type SearchItem,
  type SearchRequest,
  type SearchResult,
} from './types.js';
import { normalize } from './validation.js';

const labels: Record<Clarification, string> = {
  region: 'Which city or area should I search?',
  allergen: 'Which ingredient or allergen do you need to avoid?',
  place: 'Which place are you asking about?',
  intent: 'What would you like to find out about this destination?',
};

const viLabels: Record<Clarification, string> = {
  region: 'Bạn muốn tìm ở thành phố hoặc khu vực nào?',
  allergen: 'Bạn cần tránh thành phần hoặc chất gây dị ứng nào?',
  place: 'Bạn đang hỏi về địa điểm nào?',
  intent: 'Bạn muốn tìm hiểu điều gì về địa phương này?',
};

const allergyWords = /\b(?:di ung|allerg(?:y|ies|ic|en))\b/;
const commonAllergens = [
  ['shrimp', /\b(?:tom|shrimp|prawns?)\b/],
  ['crab', /\b(?:cua|crab)\b/],
  ['shellfish', /\b(?:dong vat co vo|shellfish)\b/],
  ['seafood', /\b(?:hai san|seafood)\b/],
  ['peanut', /\b(?:dau phong|lac|peanuts?)\b/],
  ['egg', /\b(?:trung|eggs?)\b/],
  ['milk', /\b(?:sua|milk)\b/],
  ['fish', /\b(?:ca|fish)\b/],
  ['soy', /\b(?:dau nanh|soy)\b/],
  ['wheat', /\b(?:lua mi|wheat)\b/],
  ['sesame', /\b(?:me|vung|sesame)\b/],
] as const;

function explicitAllergens(query: string) {
  return query.split(/[.!?;\n]+/).flatMap((part) => {
    const normalized = normalize(part);
    const marker = allergyWords.exec(normalized);
    if (!marker || /\b(?:khong|not|no) $/.test(normalized.slice(0, marker.index))) return [];
    const tail = normalized
      .slice(marker.index + marker[0].length)
      .split(/\b(?:nhung|tim|muon|gan|o dau|but|find|near|where)\b/)[0];
    const found = commonAllergens
      .filter(([, pattern]) => pattern.test(tail))
      .map(([value]) => value);
    return found.length
      ? found
      : commonAllergens
          .filter(([, pattern]) => pattern.test(normalized.slice(0, marker.index)))
          .map(([value]) => value);
  });
}

function result(
  status: SearchResult['status'],
  interpretedFilters: Filters,
  blocks: Block[] = [],
  items: SearchItem[] = [],
  warnings: string[] = [],
): SearchResult {
  const question = blocks.find((block) => block.type === 'question');
  return {
    status,
    interpretedFilters,
    requiresClarification: !!question,
    clarificationQuestion: question?.text ?? null,
    blocks,
    items,
    warnings,
  };
}

function matchesText(value: string, word: string) {
  const keyword = normalize(word);
  return !!keyword && (' ' + normalize(value) + ' ').includes(' ' + keyword + ' ');
}

function interestMatch(record: DiscoveryRecord, interest: Interest) {
  if (record.kind === 'FOOD') return interest === 'FOOD';
  return !!record.type && (interestTypes[interest] as readonly string[]).includes(record.type);
}

function conflicts(record: DiscoveryRecord, exclusions: string[]) {
  return exclusions.some((allergen) =>
    (record.knownAllergens ?? []).some(
      (known) =>
        allergen === known ||
        (['shellfish', 'seafood'].includes(allergen) && ['shrimp', 'crab'].includes(known)) ||
        (allergen === 'seafood' && known === 'fish'),
    ),
  );
}

function assess(record: DiscoveryRecord, filters: Filters): SearchItem[] {
  if (filters.region && !matchesRegion(record.region, filters.region)) return [];
  if (filters.kind && filters.kind !== record.kind) return [];
  if (filters.placeTypes?.length && !(record.type && filters.placeTypes.includes(record.type)))
    return [];
  if (filters.priceLimit && record.priceVnd !== undefined && record.priceVnd > filters.priceLimit)
    return [];
  const exclusions = filters.excludedAllergens ?? [];
  if (conflicts(record, exclusions)) return [];
  const terms = filters.terms ?? [];
  if (
    !record.provider &&
    terms.length &&
    !terms.some((term) =>
      [record.name, ...(record.terms ?? [])].some((value) => matchesText(value, term)),
    )
  )
    return [];
  const cuisineUnknown =
    !!filters.cuisineRegion &&
    !record.cuisines?.some((region) => matchesRegion(region, filters.cuisineRegion!));
  if (cuisineUnknown && !record.provider) return [];

  const unknown = [...(filters.requirements ?? [])];
  if (filters.priceLimit && record.priceVnd === undefined) unknown.push('Price');
  if (exclusions.length) unknown.push('Ingredients and cross-contact');
  if (cuisineUnknown) unknown.push('Cuisine or menu');
  if (record.provider && terms.length && !terms.some((term) => matchesText(record.name, term))) {
    unknown.push('Requested dish or place name');
  }
  return [
    {
      ...record,
      mapsUrl:
        record.mapsUrl ??
        (record.kind !== 'FOOD' ? mapsLink(record.name, record.region) : undefined),
      ...(exclusions.length
        ? ({
            ingredientKnowledge: record.ingredientKnowledge ?? 'UNKNOWN',
            crossContactKnowledge: record.crossContactKnowledge ?? 'UNKNOWN',
          } as const)
        : {}),
      match: unknown.length ? 'UNVERIFIED' : 'MATCH',
      unknown: [...new Set(unknown)],
    },
  ];
}

const remoteKeywords: Record<Interest, string> = {
  FOOD: 'quán ăn đặc sản',
  CULTURE: 'di tích bảo tàng',
  SCENERY: 'địa điểm ngắm cảnh chụp ảnh',
  RELAXATION: 'công viên quán cà phê',
  OUTDOORS: 'điểm tham quan thiên nhiên',
  FAMILY: 'điểm vui chơi gia đình',
  SHOPPING: 'chợ mua sắm',
  NIGHTLIFE: 'giải trí về đêm',
  STAY: 'khách sạn',
};

function makeQueries(
  filters: Filters,
  specialtyTerms: string[],
): { text: string; type?: PlaceType }[] {
  const suffix = [...new Set([filters.cuisineRegion, filters.region].filter(Boolean))].join(' ');
  const terms = filters.terms?.length ? filters.terms : specialtyTerms;
  const queries = filters.placeTypes?.length
    ? filters.placeTypes.map((type) => ({
        type,
        text: [...terms.slice(0, 1), type, suffix].join(' '),
      }))
    : terms.length
      ? terms.map((term) => ({ text: [term, suffix].join(' ') }))
      : (filters.interests ?? []).map((interest) => ({
          text: [remoteKeywords[interest], suffix].join(' '),
        }));
  if (queries.length) return queries.slice(0, 3);
  const kind =
    filters.kind === 'RESTAURANT'
      ? 'quán ăn'
      : filters.kind === 'HOTEL'
        ? 'khách sạn'
        : 'địa điểm du lịch';
  return [{ text: [kind, suffix].join(' ') }];
}

function groups(items: SearchItem[], interests: Interest[], separate: boolean): Block[] {
  if (!interests.length)
    return items.length ? [{ type: 'places', ids: items.map((item) => item.id) }] : [];
  const remaining = new Set(items.map((item) => item.id));
  const blocks = interests.flatMap((interest): Block[] => {
    const ids = items
      .filter((item) => (separate || remaining.has(item.id)) && interestMatch(item, interest))
      .map((item) => item.id);
    ids.forEach((id) => remaining.delete(id));
    return ids.length ? [{ type: 'places', interest, ids }] : [];
  });
  if (remaining.size) blocks.push({ type: 'places', ids: [...remaining] });
  return blocks;
}

@Injectable()
export class DiscoveryService {
  constructor(private readonly providers: DiscoveryProviders) {}

  private async livePlaces(filters: Filters, terms: string[], warnings: string[]) {
    if (!filters.region || filters.kind === 'FOOD' || !process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY)
      return [];
    const lookups = await Promise.allSettled(
      makeQueries(filters, terms).map((query) =>
        this.providers.places(query.text, filters, query.type),
      ),
    );
    if (lookups.some((entry) => entry.status === 'rejected'))
      warnings.push('Live place search is partially unavailable.');
    return lookups.flatMap((entry) => (entry.status === 'fulfilled' ? entry.value : []));
  }

  async search(request: SearchRequest): Promise<SearchResult> {
    const known = request.confirmedFilters ?? {};
    const focused = catalog.find(
      (item) => item.id === request.referencePlaceId && item.kind !== 'FOOD',
    );
    const focus = focused ? { name: focused.name, region: focused.region } : undefined;
    const priorText = [request.previousQuery, request.query].filter(Boolean).join('\n');
    const allergyText = normalize(priorText);
    const protectedAllergens = [
      ...new Set([...(known.excludedAllergens ?? []), ...explicitAllergens(priorText)]),
    ].slice(0, 8);
    let interpretation: Interpretation = { intent: 'discover', filters: {} };
    if (request.mode === 'natural') {
      try {
        interpretation = await this.providers.interpret(request, focus);
      } catch {
        return result(
          'unavailable',
          {
            region: request.anchor,
            ...known,
            excludedAllergens: protectedAllergens,
          },
          [
            {
              type: 'notice',
              text: allergyWords.test(allergyText)
                ? 'Natural-language search is unavailable. Check and enter all allergy exclusions before using manual search.'
                : 'Natural-language search is unavailable. Continue with manual filters.',
            },
          ],
        );
      }
    }

    const model = Object.fromEntries(
      Object.entries(interpretation.filters).filter(([, value]) => value !== undefined),
    );
    const retained = { ...known };
    for (const key of interpretation.clearFilters ?? []) delete retained[key];
    const filters: Filters = { ...retained, ...model };
    if (!filters.region && !interpretation.clearFilters?.includes('region'))
      filters.region = request.anchor;
    if (request.mode === 'natural') {
      filters.excludedAllergens = [
        ...new Set([...protectedAllergens, ...(filters.excludedAllergens ?? [])]),
      ].slice(0, 8);
      filters.requirements = [
        ...new Set([...(known.requirements ?? []), ...(filters.requirements ?? [])]),
      ].slice(0, 8);
    }
    const warnings: string[] = [];
    const blocks: Block[] = [];
    const question = (field: Clarification) =>
      result(
        'clarification',
        filters,
        [
          ...blocks,
          {
            type: 'question',
            text: /[à-ỹđ]/iu.test(priorText) ? viLabels[field] : labels[field],
            field,
          },
        ],
        [],
        warnings,
      );

    if (
      interpretation.clarification === 'allergen' ||
      (allergyWords.test(allergyText) &&
        !filters.excludedAllergens?.length &&
        !/\b(?:khong di ung|no allergies|not allergic)\b/.test(allergyText))
    )
      return question('allergen');

    if (interpretation.intent === 'greeting')
      return result('information', filters, [
        {
          type: 'answer',
          text: 'Tell me a destination and what you would like to explore, or ask about a local place.',
        },
      ]);
    if (interpretation.intent === 'outside')
      return result('information', filters, [
        {
          type: 'notice',
          text: 'I can help with travel questions, local places, and discovery filters.',
        },
      ]);
    if (interpretation.intent === 'directions') {
      if (interpretation.clarification === 'place' || !filters.terms?.length)
        return question('place');
      blocks.push({ type: 'notice', text: 'Choose a place below to open directions in Maps.' });
    }

    const specialties =
      !!filters.cuisineRegion &&
      matchesRegion('Hải Phòng', filters.cuisineRegion) &&
      (interpretation.intent === 'discover' ||
        /\b(specialties|dac san|mon an)\b/.test(normalize(interpretation.topic ?? '')));
    const topic = interpretation.topic;
    let searchTerms = specialties
      ? catalog.filter((item) => item.kind === 'FOOD').map((item) => item.name)
      : [];
    const notes = specialties ? specialtyNotes : [];
    if (notes.length) blocks.push({ type: 'sources', items: notes });
    const placesFirst =
      !interpretation.clarification &&
      interpretation.intent !== 'knowledge' &&
      interpretation.firstTool === 'places' &&
      !!filters.region;
    const firstCandidates = placesFirst ? await this.livePlaces(filters, [], warnings) : [];
    const matchBeforeLookup =
      placesFirst &&
      [...catalog, ...firstCandidates].some((record) =>
        assess(record, filters).some((item) => item.match === 'MATCH'),
      );
    if (
      topic &&
      !specialties &&
      interpretation.clarification !== 'place' &&
      (filters.region || filters.cuisineRegion || interpretation.intent === 'knowledge') &&
      !(interpretation.lookupWhen === 'if_empty' && matchBeforeLookup) &&
      !/[\\@]|https?:|\b\d{8,}\b/i.test(topic) &&
      !allergyWords.test(normalize(topic))
    ) {
      try {
        const knowledge = await this.providers.knowledge(topic);
        if (knowledge.length) blocks.push({ type: 'sources', items: knowledge });
        if (
          !placesFirst &&
          interpretation.intent === 'discover' &&
          !interpretation.clarification &&
          filters.region &&
          !filters.terms?.length &&
          knowledge.length &&
          process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY
        ) {
          searchTerms = await this.providers.expandTerms(topic, knowledge);
        }
      } catch {
        warnings.push('Some public information could not be retrieved or used for place search.');
      }
    }
    if (interpretation.clarification) return question(interpretation.clarification);
    if (interpretation.intent === 'knowledge') {
      const found = blocks.some((block) => block.type === 'sources');
      if (!found)
        blocks.push({
          type: 'notice',
          text: 'No source excerpt for this question could be verified.',
        });
      return result(
        found ? 'information' : warnings.length ? 'unavailable' : 'no_matches',
        filters,
        blocks,
        [],
        warnings,
      );
    }
    if (request.mode === 'natural' && !filters.region) return question('region');

    const records = [
      ...catalog,
      ...(placesFirst ? firstCandidates : await this.livePlaces(filters, searchTerms, warnings)),
    ];

    const interests = filters.interests ?? [];
    const score = (record: SearchItem) =>
      interests.filter((interest) => interestMatch(record, interest)).length * 3 +
      (filters.preferences ?? []).filter((term) => matchesText(record.name, term)).length;
    const items = [...new Map(records.map((record) => [record.id, record])).values()]
      .flatMap((record) => assess(record, filters))
      .sort(
        (a, b) => Number(a.match !== 'MATCH') - Number(b.match !== 'MATCH') || score(b) - score(a),
      )
      .slice(0, 24);
    if (filters.excludedAllergens?.length && items.length) {
      warnings.push(
        'No allergy-safety guarantee. Confirm ingredients, preparation and cross-contact with the establishment.',
      );
    }
    blocks.push(...groups(items, interests, interpretation.separateInterests ?? false));
    const status = items.some((item) => item.match === 'MATCH')
      ? 'results'
      : items.length
        ? 'unverified'
        : warnings.length
          ? 'unavailable'
          : 'no_matches';
    return result(status, filters, blocks, items, warnings);
  }
}
