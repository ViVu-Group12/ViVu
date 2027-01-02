import { Inject, Injectable, Optional } from '@nestjs/common';
import { allergyQuestion } from './allergy-question.js';
import { catalog, specialtyNotes } from './catalog.js';
import { CatalogDiscoveryService } from './catalog-discovery.service.js';
import { DiscoveryProviders, mapsLink, matchesRegion } from './providers.js';
import {
  interestTypes,
  placeKind,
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
import { canonicalAllergen, normalize } from './validation.js';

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
const privateInput = /[\\@]|https?:|www\.|(?:\d[ .()-]*){8}/i;
const generalAdvice =
  /\b(best time to visit|best season|what to pack|should i pack|packing|etiquette|local customs|mua nao dep|nen di mua nao|nen mang gi|phong tuc)\b/;
const liveFacts =
  /\b(open|opening|closed|closes?|hours?|weather|forecast|today|tomorrow|now|current|latest|prices?|tickets?|schedule|gio|mo cua|dong cua|gia|ve|hom nay|ngay mai|thoi tiet|hien tai)\b/;
const allergyMarker = /(?<![\p{L}\p{N}])(?:dị ứng|di ung|allerg(?:y|ies|ic|en))(?![\p{L}\p{N}])/u;
const allergenName =
  /^(?:động vật có vỏ|dong vat co vo|hải sản|hai san|đậu phộng|dau phong|đậu nành|dau nanh|lúa mì|lua mi|tôm|tom|cua|cá|lạc|trứng|sữa|sua|mè|vừng|shrimp|prawns?|crab|shellfish|seafood|peanuts?|eggs?|milk|fish|soy|wheat|sesame)(?![\p{L}\p{N}])/u;

function allergyClauses(query: string) {
  return query
    .toLowerCase()
    .normalize('NFC')
    .split(/[.!?;\n]+|,\s*(?=(?:tôi|mẹ|bạn|chị|anh|i|my|we|they)\s)/u)
    .flatMap((part) => {
      const marker = allergyMarker.exec(part);
      if (!marker) return [];
      const prefix = normalize(part.slice(0, marker.index));
      if (/(?:^| )(?:khong(?: bi)?|not|no)$/.test(prefix)) return [];
      const tail = part
        .slice(marker.index + marker[0].length)
        .trim()
        .replace(/^(?:với|voi|to)\s+/u, '');
      // English also permits a compound noun such as "shrimp allergy".
      const prefixName = ['allergy', 'allergies'].includes(marker[0])
        ? allergenName.exec(part.slice(0, marker.index).trim().split(/\s+/).at(-1) ?? '')?.[0]
        : undefined;
      const allergens = prefixName ? [canonicalAllergen(prefixName)] : [];
      let remaining = tail;
      let unresolved = /^[\p{L}\p{N}]/u.test(tail) ? tail : '';
      while (remaining) {
        const name = allergenName.exec(remaining)?.[0];
        if (!name) break;
        allergens.push(canonicalAllergen(name));
        unresolved = '';
        const separator = /^(?:\s*,\s*|\s+(và|va|hoặc|hoac|and|or)\s+)/u.exec(
          remaining.slice(name.length),
        );
        if (!separator) break;
        remaining = remaining.slice(name.length + separator[0].length);
        if (separator[1] && !/^(?:want|need|would|muốn|cần|tìm)\s/u.test(remaining))
          unresolved = remaining;
      }
      return [{ allergens, unresolved }];
    });
}

// Complete category + area requests also work with unaccented Vietnamese.
// Relative terms take precedence even when a provider misclassifies the turn.
function independentRequest(query: string, interpretation: Interpretation) {
  const text = normalize(query);
  if (
    interpretation.intent !== 'discover' ||
    /\b(hon|gan|them|nhu cu|nhu tren|van giu|quanh day|o do|cheaper|near|nearer|closer|more|same|those|instead)\b/.test(
      text,
    )
  )
    return false;
  const category =
    /\b(ca phe|cafe|coffee shops?|cafes|khach san|hotels?|nha hang|restaurants?|quan an|bao tang|museums?)\b/;
  return (
    interpretation.newSearch === true || (category.test(text) && /\b(o|tai|in)\s+\w+/.test(text))
  );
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
  const types = record.providerTypes ?? (record.type ? [record.type] : []);
  return types.some((type) => (interestTypes[interest] as readonly PlaceType[]).includes(type));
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
  const { providerTypes, ...publicRecord } = record;
  const types = providerTypes ?? (record.type ? [record.type] : []);
  const type = filters.placeTypes?.length
    ? filters.placeTypes.find(
        (requested) =>
          types.includes(requested) &&
          (!filters.kind || !providerTypes || placeKind(requested) === filters.kind),
      )
    : types.find(
        (candidate) => !filters.kind || !providerTypes || placeKind(candidate) === filters.kind,
      );
  const kind = providerTypes && type ? placeKind(type) : record.kind;
  if (filters.kind && filters.kind !== kind) return [];
  if (filters.placeTypes?.length && !type) return [];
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
      ...publicRecord,
      type,
      kind,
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

function groups(
  items: SearchItem[],
  interests: Interest[],
  separate: boolean,
  records: ReadonlyMap<string, DiscoveryRecord>,
): Block[] {
  if (!interests.length)
    return items.length ? [{ type: 'places', ids: items.map((item) => item.id) }] : [];
  const remaining = new Set(items.map((item) => item.id));
  const blocks = interests.flatMap((interest): Block[] => {
    const ids = items
      .filter(
        (item) =>
          (separate || remaining.has(item.id)) &&
          interestMatch(records.get(item.id) ?? item, interest),
      )
      .map((item) => item.id);
    ids.forEach((id) => remaining.delete(id));
    return ids.length ? [{ type: 'places', interest, ids }] : [];
  });
  if (remaining.size) blocks.push({ type: 'places', ids: [...remaining] });
  return blocks;
}

function dedupeDiscoveryRecords(records: DiscoveryRecord[]): DiscoveryRecord[] {
  const byId = new Map<string, DiscoveryRecord>();
  const seenIdentity = new Set<string>();
  for (const record of records) {
    if (byId.has(record.id)) continue;
    const identityKey = `${normalize(record.name)}::${normalize(record.region)}`;
    if (identityKey !== '::' && seenIdentity.has(identityKey)) continue;
    byId.set(record.id, record);
    if (identityKey !== '::') seenIdentity.add(identityKey);
  }
  return [...byId.values()];
}

@Injectable()
export class DiscoveryService {
  constructor(
    @Inject(DiscoveryProviders) private readonly providers: DiscoveryProviders,
    @Optional()
    @Inject(CatalogDiscoveryService)
    private readonly catalogService?: CatalogDiscoveryService,
  ) {}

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
    let cachedDbRecords: DiscoveryRecord[] | undefined;
    const getSharedCatalog = async () => {
      if (!cachedDbRecords) {
        cachedDbRecords = this.catalogService
          ? await this.catalogService.listEligibleForSearch()
          : [];
      }
      return dedupeDiscoveryRecords([...cachedDbRecords, ...catalog]);
    };
    const known = request.confirmedFilters ?? {};
    let focused = catalog.find(
      (item) => item.id === request.referencePlaceId && item.kind !== 'FOOD',
    );
    if (!focused && request.referencePlaceId && this.catalogService) {
      focused = (await getSharedCatalog()).find(
        (item) => item.id === request.referencePlaceId && item.kind !== 'FOOD',
      );
    }
    const focus = focused ? { name: focused.name, region: focused.region } : undefined;
    const priorText = [request.previousQuery, request.query].filter(Boolean).join('\n');
    const priorAllergies = allergyClauses(request.previousQuery ?? '');
    const currentAllergies = allergyClauses(request.query ?? '');
    const allergies = [...priorAllergies, ...currentAllergies];
    const protectedAllergens = [
      ...new Set([
        ...(known.excludedAllergens ?? []),
        ...allergies.flatMap(({ allergens }) => allergens),
      ]),
    ].slice(0, 8);
    const questionBlock = (field: Clarification): Block => ({
      type: 'question',
      text: /[à-ỹđ]/iu.test(priorText) ? viLabels[field] : labels[field],
      field,
    });
    let interpretation: Interpretation = { intent: 'discover', filters: {} };
    if (request.mode === 'natural') {
      try {
        interpretation = await this.providers.interpret(request, focus);
      } catch {
        return result(
          'unavailable',
          {
            ...known,
            region: known.region ?? request.anchor,
            excludedAllergens: protectedAllergens,
          },
          [
            {
              type: 'notice',
              text: allergies.length
                ? 'Natural-language search is unavailable. Check and enter all allergy exclusions before using manual search.'
                : 'Natural-language search is unavailable. Continue with manual filters.',
            },
            ...(currentAllergies.some(
              ({ allergens, unresolved }) => !allergens.length || unresolved,
            ) ||
            (priorAllergies.length && !protectedAllergens.length)
              ? [questionBlock('allergen')]
              : []),
          ],
        );
      }
    }

    const model = Object.fromEntries(
      Object.entries(interpretation.filters).filter(
        ([, value]) => value !== undefined && (!Array.isArray(value) || value.length > 0),
      ),
    );
    const fresh =
      request.mode === 'natural' &&
      !!request.previousQuery &&
      independentRequest(request.query ?? '', interpretation);
    if (
      fresh &&
      protectedAllergens.length &&
      !currentAllergies.length &&
      interpretation.clarification !== 'allergen'
    ) {
      const vi =
        /[à-ỹđ]/iu.test(request.query ?? '') ||
        /\b(quan|tim|khach san|ca phe|nha hang|tai|o)\b/.test(normalize(request.query ?? ''));
      return result('clarification', { ...known, excludedAllergens: protectedAllergens }, [
        { type: 'question', field: 'allergen', text: allergyQuestion(protectedAllergens, vi) },
      ]);
    }
    const retained: Filters = fresh ? {} : { ...known };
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
      result('clarification', filters, [...blocks, questionBlock(field)], [], warnings);

    const modelAllergens = interpretation.filters.excludedAllergens ?? [];
    const unresolvedCurrentAllergy = currentAllergies.some(
      ({ allergens, unresolved }) =>
        (!allergens.length || !!unresolved) &&
        !modelAllergens.some((name) =>
          (normalize(unresolved) + ' ').startsWith(normalize(name) + ' '),
        ),
    );
    if (
      request.mode === 'natural' &&
      (interpretation.clarification === 'allergen' ||
        unresolvedCurrentAllergy ||
        (priorAllergies.length > 0 && !filters.excludedAllergens?.length))
    ) {
      filters.excludedAllergens = protectedAllergens;
      return question('allergen');
    }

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

    const exclusions = filters.excludedAllergens ?? [];
    const conflictingDishes = catalog.filter(
      (item) => item.kind === 'FOOD' && conflicts(item, exclusions),
    );
    const conflictsWithTerm = (term: string) =>
      conflictingDishes.some((item) =>
        [item.name, ...(item.terms ?? [])].some((name) => matchesText(term, name)),
      );
    if (filters.terms?.some(conflictsWithTerm))
      return result('no_matches', filters, [
        {
          type: 'notice',
          text: 'A requested dish conflicts with an allergen exclusion. Choose a different dish or edit your filters.',
        },
      ]);

    const specialties =
      !!filters.cuisineRegion &&
      matchesRegion('Hải Phòng', filters.cuisineRegion) &&
      (interpretation.intent === 'discover' ||
        /\b(specialties|dac san|mon an)\b/.test(normalize(interpretation.topic ?? '')));
    const topic = interpretation.topic;
    let searchTerms = specialties
      ? catalog
          .filter((item) => item.kind === 'FOOD' && !conflictingDishes.includes(item))
          .map((item) => item.name)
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
      [...(await getSharedCatalog()), ...firstCandidates].some((record) =>
        assess(record, filters).some((item) => item.match === 'MATCH'),
      );
    const webLookupWarning =
      'Some public information could not be retrieved or used for place search.';
    if (
      topic &&
      !specialties &&
      interpretation.clarification !== 'place' &&
      (filters.region || filters.cuisineRegion || interpretation.intent === 'knowledge') &&
      !(interpretation.lookupWhen === 'if_empty' && matchBeforeLookup) &&
      !privateInput.test(topic) &&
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
          searchTerms = (await this.providers.expandTerms(topic, knowledge)).filter(
            (term) => !conflictsWithTerm(term),
          );
        }
      } catch {
        warnings.push(webLookupWarning);
      }
    }
    if (interpretation.clarification) return question(interpretation.clarification);
    if (interpretation.intent === 'knowledge') {
      let found = blocks.some((block) => block.type === 'sources');
      const rawQuery = request.query?.trim() ?? '';
      const directContext = [rawQuery, topic, filters.region, request.anchor]
        .filter(Boolean)
        .join(' ');
      const safeForDirectAnswer =
        generalAdvice.test(normalize(rawQuery)) &&
        !liveFacts.test(normalize(directContext)) &&
        !privateInput.test(directContext) &&
        !allergyWords.test(normalize(directContext)) &&
        allergies.length === 0 &&
        exclusions.length === 0;
      if (!found && safeForDirectAnswer) {
        try {
          const text = await this.providers.answer(rawQuery, filters.region ?? request.anchor);
          if (text) {
            blocks.push({ type: 'answer', text });
            found = true;
            warnings.push(
              'General travel guidance without a live verified source; confirm time-sensitive details like hours, weather, and prices locally.',
            );
          }
        } catch {
          // Fall through to the verified-source notice below.
        }
      }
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

    const records = dedupeDiscoveryRecords([
      ...(await getSharedCatalog()),
      ...(placesFirst ? firstCandidates : await this.livePlaces(filters, searchTerms, warnings)),
    ]);

    const recordsById = new Map(records.map((record) => [record.id, record]));
    const interests = filters.interests ?? [];
    const score = (record: SearchItem) =>
      interests.filter((interest) => interestMatch(recordsById.get(record.id) ?? record, interest))
        .length *
        3 +
      (filters.preferences ?? []).filter((term) => matchesText(record.name, term)).length;
    const items = [...recordsById.values()]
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
    blocks.push(
      ...groups(items, interests, interpretation.separateInterests ?? false, recordsById),
    );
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
