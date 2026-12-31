import { useEffect, useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { asksToKeepAllergens } from '../../../api/src/discovery/allergy-question';
import { api, ApiFailure } from '../api';
import {
  dedupeSearchItems,
  describeActiveFilters,
  fromNaturalFilters,
} from '../explore/sharedDiscoveryState';
import type {
  Block,
  Filters,
  Interest,
  PlaceType,
  SearchItem,
  SearchRequest,
  SearchResult,
} from '../../../api/src/discovery/types';
import sendIcon from '../assets/explore/send.svg';
import {
  MAX_CHAT_TURNS,
  clearAssistantChat,
  readAssistantChat,
  saveAssistantChat,
  type ChatTurn,
} from './chatStorage';
import './discovery.css';

const interests: Record<Interest, string> = {
  FOOD: 'Food',
  CULTURE: 'Culture',
  SCENERY: 'Scenery & photography',
  RELAXATION: 'Relaxation',
  OUTDOORS: 'Outdoors',
  FAMILY: 'Family',
  SHOPPING: 'Shopping',
  NIGHTLIFE: 'Nightlife',
  STAY: 'Stay',
};
const labels: Record<SearchResult['status'], string> = {
  results: 'Places to explore',
  information: 'Local information',
  clarification: 'A little more context',
  no_matches: 'No matching places found',
  unverified: 'Candidates need verification',
  unavailable: 'Search temporarily unavailable',
};
const examples = [
  'Tìm đặc sản Hải Phòng',
  'Mình muốn tìm hiểu văn hóa và chụp ảnh ở Đà Nẵng',
  'Thời tiết Đà Nẵng tháng 5 thế nào?',
];
const areaPlaceholder = 'City or region';
const embedKey = import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY?.trim();
const typeLabels: Record<PlaceType, string> = {
  restaurant: 'Restaurant',
  market: 'Market',
  bakery: 'Bakery',
  cafe: 'Cafe',
  historical_landmark: 'Historical landmark',
  museum: 'Museum',
  cultural_center: 'Cultural center',
  tourist_attraction: 'Tourist attraction',
  observation_deck: 'Observation deck',
  park: 'Park',
  beach: 'Beach',
  garden: 'Garden',
  national_park: 'National park',
  hiking_area: 'Hiking area',
  aquarium: 'Aquarium',
  zoo: 'Zoo',
  shopping_mall: 'Shopping mall',
  bar: 'Bar',
  night_club: 'Night club',
  live_music_venue: 'Live music venue',
  hotel: 'Hotel',
  guest_house: 'Guest house',
  hostel: 'Hostel',
};
const placeTypes = Object.keys(typeLabels) as PlaceType[];

function isDiscoveryFallback(status: number, body: unknown): body is SearchResult {
  return (
    status === 503 &&
    !!body &&
    typeof body === 'object' &&
    'status' in body &&
    body.status === 'unavailable' &&
    'blocks' in body &&
    Array.isArray(body.blocks) &&
    'items' in body &&
    Array.isArray(body.items) &&
    'interpretedFilters' in body &&
    !!body.interpretedFilters
  );
}

function words(value: string) {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function safeUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

function externalDirections(place: SearchItem) {
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('destination', [place.name, place.address ?? place.region].join(' '));
  if (place.provider === 'GOOGLE')
    url.searchParams.set('destination_place_id', place.id.slice('google:'.length));
  return url.href;
}

function embedPlace(place: SearchItem) {
  if (!embedKey || !place.mapsUrl) return undefined;
  const url = new URL('https://www.google.com/maps/embed/v1/place');
  url.searchParams.set('key', embedKey);
  url.searchParams.set(
    'q',
    place.provider === 'GOOGLE'
      ? 'place_id:' + place.id.slice('google:'.length)
      : [place.name, place.address ?? place.region].join(', '),
  );
  return url.href;
}

function FilterForm({
  value,
  update,
  busy,
  submit,
  awaiting,
  open,
  onToggle,
}: {
  value: Filters;
  update: (next: Filters) => void;
  busy: boolean;
  submit: (event: FormEvent) => void;
  awaiting: SearchResult['requiresClarification'];
  open: boolean;
  onToggle: () => void;
}) {
  function toggle(interest: Interest) {
    const current = value.interests ?? [];
    if (!current.includes(interest) && current.length >= 4) return;
    update({
      ...value,
      interests: current.includes(interest)
        ? current.filter((item) => item !== interest)
        : [...current, interest],
    });
  }

  return (
    <details className="discovery-filters" open={open}>
      <summary
        onClick={(event) => {
          event.preventDefault();
          onToggle();
        }}
      >
        Editable filters
      </summary>
      <form onSubmit={submit}>
        <div className="discovery-filter-grid">
          <label>
            Search area
            <input
              placeholder={areaPlaceholder}
              maxLength={100}
              value={value.region ?? ''}
              onChange={(event) => update({ ...value, region: event.target.value })}
            />
          </label>
          <label>
            Cuisine origin
            <input
              placeholder="Optional"
              maxLength={100}
              value={value.cuisineRegion ?? ''}
              onChange={(event) => update({ ...value, cuisineRegion: event.target.value })}
            />
          </label>
          <label>
            Result kind
            <select
              value={value.kind ?? ''}
              onChange={(event) =>
                update({ ...value, kind: (event.target.value || undefined) as Filters['kind'] })
              }
            >
              <option value="">Any kind</option>
              <option value="DESTINATION">Places to visit</option>
              <option value="FOOD">Dishes</option>
              <option value="RESTAURANT">Food and drink venues</option>
              <option value="HOTEL">Accommodation</option>
            </select>
          </label>
          <label>
            Maximum price (VND)
            <input
              type="number"
              min="1"
              step="1"
              value={value.priceLimit ?? ''}
              onChange={(event) =>
                update({
                  ...value,
                  priceLimit: event.target.value ? Number(event.target.value) : undefined,
                })
              }
            />
          </label>
          <label>
            Names or dishes
            <input
              value={value.terms?.join(',') ?? ''}
              onChange={(event) =>
                update({ ...value, terms: event.target.value.split(',').slice(0, 8) })
              }
            />
          </label>
          <label>
            Allergens to exclude
            <input
              value={value.excludedAllergens?.join(',') ?? ''}
              onChange={(event) =>
                update({ ...value, excludedAllergens: event.target.value.split(',').slice(0, 8) })
              }
            />
          </label>
          <label>
            Exact place types
            <select
              value={
                value.placeTypes?.length === 1
                  ? value.placeTypes[0]
                  : value.placeTypes?.length
                    ? 'multiple'
                    : ''
              }
              onChange={(event) =>
                update({
                  ...value,
                  placeTypes: placeTypes.filter((type) => type === event.target.value),
                })
              }
            >
              <option value="">Any type</option>
              {value.placeTypes && value.placeTypes.length > 1 && (
                <option value="multiple" disabled>
                  {value.placeTypes.join(', ')}
                </option>
              )}
              {placeTypes.map((type) => (
                <option key={type} value={type}>
                  {typeLabels[type]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Other requirements
            <input
              value={value.requirements?.join(',') ?? ''}
              onChange={(event) =>
                update({ ...value, requirements: event.target.value.split(',').slice(0, 8) })
              }
            />
          </label>
          <label>
            Preferences
            <input
              value={value.preferences?.join(',') ?? ''}
              onChange={(event) =>
                update({ ...value, preferences: event.target.value.split(',').slice(0, 8) })
              }
            />
          </label>
        </div>
        <div className="discovery-chips" aria-label="Experience interests">
          {Object.entries(interests).map(([valueKey, label]) => (
            <button
              key={valueKey}
              type="button"
              className="discovery-chip"
              aria-pressed={value.interests?.includes(valueKey as Interest) ?? false}
              disabled={
                busy ||
                ((value.interests?.length ?? 0) >= 4 &&
                  !value.interests?.includes(valueKey as Interest))
              }
              onClick={() => toggle(valueKey as Interest)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="actions">
          <button type="submit" className="secondary" disabled={busy}>
            Search with these filters
          </button>
          {awaiting && (
            <small>Review the missing information before applying manual filters.</small>
          )}
        </div>
      </form>
    </details>
  );
}

function PlaceCard({
  place,
  selected,
  select,
  onSelectPlace,
  placeActionLabel,
}: {
  place: SearchItem;
  selected: boolean;
  select: (place: SearchItem) => void;
  onSelectPlace?: (place: SearchItem) => void;
  placeActionLabel?: string;
}) {
  const handleSelectPlace = () => {
    if (place.mapsUrl) select(place);
    onSelectPlace?.(place);
  };
  return (
    <li className={'discovery-card' + (place.provider === 'GOOGLE' ? ' discovery-google' : '')}>
      <div className="discovery-card-head">
        {onSelectPlace ? (
          <h4>
            <button type="button" className="discovery-card-title-btn" onClick={handleSelectPlace}>
              {place.name}
            </button>
          </h4>
        ) : (
          <h4>{place.name}</h4>
        )}
        {place.provider === 'GOOGLE' && (
          <small translate="no" className="google-attribution">
            Google Maps
          </small>
        )}
      </div>
      <p className="discovery-card-address">{place.address ?? place.region}</p>
      {place.match === 'UNVERIFIED' && (
        <small className="discovery-unknown">Unverified · {place.unknown.join(', ')}</small>
      )}
      <div className="discovery-links">
        {onSelectPlace && (
          <button type="button" className="discovery-card-action" onClick={handleSelectPlace}>
            {placeActionLabel ?? 'Open place'}
          </button>
        )}
        {place.mapsUrl && (
          <button
            type="button"
            className="secondary discovery-map-btn"
            aria-pressed={selected}
            onClick={() => select(place)}
          >
            {selected ? 'Selected on map' : 'Select on map'}
          </button>
        )}
        {place.evidence.map((source) => (
          <a key={source.sourceId} href={safeUrl(source.url)} target="_blank" rel="noreferrer">
            {source.title}
          </a>
        ))}
      </div>
    </li>
  );
}

function ResultBlock({
  block,
  items,
  selected,
  select,
  onSelectPlace,
  placeActionLabel,
}: {
  block: Block;
  items: Map<string, SearchItem>;
  selected: string | undefined;
  select: (place: SearchItem) => void;
  onSelectPlace?: (place: SearchItem) => void;
  placeActionLabel?: string;
}) {
  switch (block.type) {
    case 'places':
      return (
        <section
          className="discovery-group"
          aria-label={block.interest ? interests[block.interest] : 'Places'}
        >
          {block.interest && <h3 className="discovery-group-title">{interests[block.interest]}</h3>}
          <ul className="discovery-cards">
            {block.ids.map((id) => {
              const place = items.get(id);
              return (
                place && (
                  <PlaceCard
                    key={id}
                    place={place}
                    selected={selected === id}
                    select={select}
                    onSelectPlace={onSelectPlace}
                    placeActionLabel={placeActionLabel}
                  />
                )
              );
            })}
          </ul>
        </section>
      );
    case 'sources':
      return (
        <section className="discovery-group">
          <h3 className="discovery-group-title">Local knowledge</h3>
          <ul className="discovery-sources">
            {block.items.map((source) => (
              <li key={source.sourceId}>
                <p>{source.excerpt}</p>
                <a href={safeUrl(source.url)} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      );
    case 'question':
      return <p className="discovery-question">{block.text}</p>;
    case 'notice':
    case 'answer':
      return <p className="discovery-answer">{block.text}</p>;
  }
}

function ResultReply({
  reply,
  compact,
  selected,
  select,
  onSelectPlace,
  placeActionLabel,
  onOpenRecommended,
}: {
  reply: SearchResult;
  compact: boolean;
  selected: string | undefined;
  select: (place: SearchItem) => void;
  onSelectPlace?: (place: SearchItem) => void;
  placeActionLabel?: string;
  onOpenRecommended?: (reply: SearchResult) => void;
}) {
  const items = new Map(reply.items.map((item) => [item.id, item]));
  const isPureAnswer = reply.status === 'information' && reply.items.length === 0;
  const activeFilterSummary = isPureAnswer
    ? []
    : describeActiveFilters(fromNaturalFilters(reply.interpretedFilters));
  const hasPlaceBlocks = reply.blocks.some((block) => block.type === 'places');
  return (
    <div className="discovery-reply">
      {(!compact || !isPureAnswer) && (
        <h3 className={compact ? 'discovery-reply-label' : undefined}>
          {compact && reply.items.length > 0
            ? `Found ${reply.items.length} ${reply.items.length === 1 ? 'place' : 'places'}`
            : labels[reply.status]}
        </h3>
      )}
      {activeFilterSummary.length > 0 && (
        <p className="discovery-unknown">Filters used: {activeFilterSummary.join(' · ')}</p>
      )}
      {reply.status === 'no_matches' && (
        <p className="discovery-answer">
          Try another area or edit filters in Explore. Known conflicts remain excluded.
        </p>
      )}
      {reply.blocks.map((block, index) => (
        <ResultBlock
          key={index}
          block={block}
          items={items}
          selected={selected}
          select={select}
          onSelectPlace={onSelectPlace}
          placeActionLabel={placeActionLabel}
        />
      ))}
      {!hasPlaceBlocks && reply.items.length > 0 && (
        <section className="discovery-group" aria-label="Places">
          <ul className="discovery-cards">
            {reply.items.map((place) => (
              <PlaceCard
                key={place.id}
                place={place}
                selected={selected === place.id}
                select={select}
                onSelectPlace={onSelectPlace}
                placeActionLabel={placeActionLabel}
              />
            ))}
          </ul>
        </section>
      )}
      {onOpenRecommended &&
        !asksToKeepAllergens(reply) &&
        !isPureAnswer &&
        reply.status !== 'unavailable' && (
          <div className="discovery-reply-footer">
            <button
              type="button"
              className="secondary discovery-recommended-btn"
              onClick={() => onOpenRecommended(reply)}
            >
              View in Recommended
            </button>
          </div>
        )}
      {reply.warnings.map((warning) => (
        <p key={warning} className="discovery-unknown">
          {warning}
        </p>
      ))}
    </div>
  );
}

function cleanFilters(value: Filters): Filters {
  return {
    ...value,
    region: value.region?.trim() || undefined,
    cuisineRegion: value.cuisineRegion?.trim() || undefined,
    terms: words(value.terms?.join(',') ?? ''),
    preferences: words(value.preferences?.join(',') ?? ''),
    excludedAllergens: words(value.excludedAllergens?.join(',') ?? ''),
    placeTypes: value.placeTypes?.filter((type) => placeTypes.includes(type)),
    requirements: words(value.requirements?.join(',') ?? ''),
  };
}

export function Discovery({
  anchor,
  onUseArea,
  initialQuestion = '',
  storageKey,
  sharedFilters,
  inheritedExclusions = [],
  onAiResult,
  stateRevisionRef,
  onBumpRevision,
  compactFilters = false,
  onSelectPlace,
  placeActionLabel,
  onOpenRecommended,
  onExpired,
}: {
  anchor: string;
  onUseArea?: (region: string) => void;
  initialQuestion?: string;
  storageKey?: string;
  sharedFilters?: Filters;
  inheritedExclusions?: string[];
  onAiResult?: (
    result: SearchResult | null,
    meta: { filters: Filters; failed?: boolean; errorMessage?: string; released?: string[] },
  ) => void;
  stateRevisionRef?: MutableRefObject<number>;
  onBumpRevision?: () => number;
  compactFilters?: boolean;
  onSelectPlace?: (place: SearchItem) => void;
  placeActionLabel?: string;
  onOpenRecommended?: (reply: SearchResult) => void;
  onExpired?: () => void;
}) {
  const [initialStored] = useState(() => readAssistantChat(storageKey));
  const [question, setQuestion] = useState(() =>
    (initialStored?.question || initialQuestion).slice(0, 500),
  );
  const previousQuestion = useRef(initialQuestion);
  useEffect(() => {
    if (initialQuestion !== previousQuestion.current) {
      setQuestion((current) => current || initialQuestion.slice(0, 500));
      previousQuestion.current = initialQuestion;
    }
  }, [initialQuestion]);
  const draftRevision = useRef(0);
  function editQuestion(value: string) {
    draftRevision.current += 1;
    setQuestion(value);
  }
  const [latest, setLatest] = useState<SearchResult | undefined>(() => initialStored?.latest);
  const [turns, setTurns] = useState<ChatTurn[]>(() => initialStored?.turns ?? []);
  const [localFilters, setFilters] = useState<Filters>(() => initialStored?.filters ?? {});
  const [filtersOpen, setFiltersOpen] = useState(!compactFilters);
  const filters = sharedFilters ?? localFilters;
  const [selected, setSelected] = useState<SearchItem>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [allergenReview, setAllergenReview] = useState(
    () => initialStored?.allergenReview ?? false,
  );
  const turnSeqRef = useRef(
    (initialStored?.turns ?? []).reduce((max, entry) => Math.max(max, entry.id), 0),
  );
  const localRevisionRef = useRef(0);
  const activeRevisionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortControllerRef.current?.abort(), []);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const readRevision = () => (stateRevisionRef ?? localRevisionRef).current;
  const bumpRevision = () => {
    if (onBumpRevision) return onBumpRevision();
    localRevisionRef.current += 1;
    return localRevisionRef.current;
  };
  const contextStart = turns.map((turn) => Boolean(turn.restartQuery)).lastIndexOf(true);
  const contextTurns = turns.slice(Math.max(0, contextStart));
  const released = sharedFilters ? [] : (contextTurns.at(-1)?.released ?? []);
  const activeExclusions = inheritedExclusions.filter((value) => !released.includes(value));
  const recentQueries = contextTurns
    .map((entry) => entry.restartQuery ?? entry.query)
    .filter((entry): entry is string => Boolean(entry))
    .slice(-3);

  useEffect(() => {
    if (!storageKey) return;
    if (!turns.length && !question.trim()) {
      clearAssistantChat(storageKey);
      return;
    }
    saveAssistantChat(storageKey, {
      turns,
      latest,
      question,
      allergenReview,
      filters,
    });
  }, [storageKey, turns, latest, question, allergenReview, filters]);

  useEffect(() => {
    if (!compactFilters) return;
    const scroller = chatScrollRef.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [compactFilters, turns.length, busy, selected?.id]);

  async function search(
    request: SearchRequest,
    confirmation?: { answer: string; removed: string[] },
  ) {
    const turn = {
      query: confirmation?.answer ?? request.query,
      restartQuery: confirmation ? request.query : undefined,
      released: confirmation?.removed ?? released,
    };
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const submittedRevision = draftRevision.current;
    const requestRevision = bumpRevision();
    activeRevisionRef.current = requestRevision;
    setBusy(true);
    setError('');
    try {
      const raw = await api<SearchResult>(
        '/discovery/search',
        { method: 'POST', body: JSON.stringify(request), signal: controller.signal },
        isDiscoveryFallback,
      );
      if (controller.signal.aborted || requestRevision !== readRevision()) return;
      if (confirmation && raw.status === 'unavailable') {
        setError(raw.blocks.find((block) => block.type === 'notice')?.text ?? labels.unavailable);
        return;
      }
      const next: SearchResult = { ...raw, items: dedupeSearchItems(raw.items) };
      const isInfoOnly =
        request.mode === 'natural' && next.status === 'information' && next.items.length === 0;
      setLatest(next);
      turnSeqRef.current += 1;
      setTurns((previous) => [
        ...previous.slice(-(MAX_CHAT_TURNS - 1)),
        { id: turnSeqRef.current, ...turn, result: next },
      ]);
      if (request.query && draftRevision.current === submittedRevision) setQuestion('');

      // Asking for consent must never replace the current Explore results.
      if (asksToKeepAllergens(next)) return;
      if (!isInfoOnly) {
        if (!compactFilters || next.status !== 'unavailable') setFilters(next.interpretedFilters);
        const needsAllergen = next.blocks.some(
          (block) => block.type === 'question' && block.field === 'allergen',
        );
        setAllergenReview(needsAllergen);
        setSelected((current) =>
          next.requiresClarification ? current : next.items.find((item) => current?.id === item.id),
        );
        const noticeMessage = next.blocks.find((block) => block.type === 'notice')?.text;
        onAiResult?.(next, {
          filters: next.interpretedFilters,
          released: confirmation?.removed,
          failed: next.status === 'unavailable',
          ...(next.status === 'unavailable' && noticeMessage
            ? { errorMessage: noticeMessage }
            : {}),
        });
      }
    } catch (err) {
      if (controller.signal.aborted || requestRevision !== readRevision()) return;
      if (err instanceof ApiFailure && err.status === 401) {
        onExpired?.();
        return;
      }
      const message = err instanceof Error ? err.message : 'Discovery request failed.';
      setError(message);
      if (confirmation) return;
      setLatest(undefined);
      turnSeqRef.current += 1;
      setTurns((previous) => [
        ...previous.slice(-(MAX_CHAT_TURNS - 1)),
        { id: turnSeqRef.current, query: request.query, error: message },
      ]);

      onAiResult?.(null, { filters, failed: true, errorMessage: message });
    } finally {
      if (activeRevisionRef.current === requestRevision) setBusy(false);
    }
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const query = question.trim();
    if (busy || !query) return;
    const pending = turns.at(-1);
    if (pending?.query && asksToKeepAllergens(pending.result)) {
      const answer = query
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[.!]+$/, '')
        .trim();
      const keep = /^(co|co giu|giu|giu lai|van giu|tiep tuc|yes|yes please|keep|keep it)$/.test(
        answer,
      );
      const remove =
        /^(khong|khong can|khong giu|bo|bo di|bo loc|no|no thanks|remove|remove it)$/.test(answer);
      if (!keep && !remove) {
        setError(pending.result?.clarificationQuestion ?? '');
        return;
      }
      const named = pending.result?.interpretedFilters.excludedAllergens ?? [];
      const removed = remove ? named : [];
      const remaining = [...new Set([...activeExclusions, ...named])].filter(
        (value) => !removed.includes(value),
      );
      if (remaining.length > 8) {
        setError(
          'Review allergen exclusions in Explore before searching. Up to eight are supported.',
        );
        return;
      }
      // Replay only the pending request. No previousQuery, selected place or stale filters.
      const constraints: Filters = {
        ...(remaining.length ? { excludedAllergens: remaining } : {}),
        ...(filters.requirements?.length ? { requirements: filters.requirements } : {}),
      };
      void search(
        {
          mode: 'natural',
          query: pending.query,
          anchor: anchor || undefined,
          confirmedFilters: Object.keys(constraints).length ? constraints : undefined,
        },
        { answer: query, removed },
      );
      return;
    }
    const previousQuery = recentQueries.join('\n').slice(-500) || undefined;
    const exclusions = [...new Set([...activeExclusions, ...(filters.excludedAllergens ?? [])])];
    if (exclusions.length > 8) {
      setError(
        'Review allergen exclusions in Explore before searching. Up to eight are supported.',
      );
      return;
    }
    const confirmedFilters = cleanFilters({ ...filters, excludedAllergens: exclusions });
    const hasFilters = Object.values(confirmedFilters).some((value) =>
      Array.isArray(value) ? value.length > 0 : value !== undefined,
    );
    void search({
      mode: 'natural',
      query,
      previousQuery,
      anchor: anchor || undefined,
      referencePlaceId: selected && !selected.provider ? selected.id : undefined,
      confirmedFilters: hasFilters ? confirmedFilters : undefined,
    });
  }

  function submitFilters(event: FormEvent) {
    event.preventDefault();
    const currentExclusions = words(filters.excludedAllergens?.join(',').toLowerCase() ?? '');
    const previousExclusions = latest?.interpretedFilters.excludedAllergens ?? [];
    if (allergenReview && !currentExclusions.some((value) => !previousExclusions.includes(value))) {
      setError(
        'Enter the allergen to exclude, or start a new search if this was a different request.',
      );
      return;
    }
    void search({
      mode: 'manual',
      anchor: anchor || undefined,
      confirmedFilters: cleanFilters(filters),
    });
  }

  function reset() {
    abortControllerRef.current?.abort();
    bumpRevision();
    clearAssistantChat(storageKey);
    setTurns([]);
    setFilters({});
    setLatest(undefined);
    setSelected(undefined);
    setQuestion('');
    setAllergenReview(false);
    setError('');
    setBusy(false);
    onAiResult?.(null, { filters: {} });
  }

  const embed = selected ? embedPlace(selected) : undefined;
  const hasMappedPlace = turns.some((turn) => turn.result?.items.some((place) => place.mapsUrl));
  const showMapSelection = compactFilters ? Boolean(selected) : Boolean(selected || hasMappedPlace);

  const mapSelectionCard = showMapSelection && (
    <aside aria-label="Map selection" className="discovery-selection-map">
      <div className="discovery-selection-map-head">
        <h3>Map selection</h3>
        {compactFilters && selected && (
          <button
            type="button"
            className="text"
            aria-label="Close map selection"
            onClick={() => setSelected(undefined)}
          >
            ×
          </button>
        )}
      </div>
      {selected ? (
        <>
          <p>
            <strong>{selected.name}</strong>
            <br />
            {selected.address ?? selected.region}
          </p>
          {embed && (
            <iframe
              title={'Map of ' + selected.name}
              src={embed}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          )}
          <div className="discovery-links">
            <a href={safeUrl(selected.mapsUrl)} target="_blank" rel="noreferrer">
              Open on Google Maps
            </a>
            <a href={externalDirections(selected)} target="_blank" rel="noreferrer">
              Open directions
            </a>
            {onUseArea && (
              <button
                className="secondary"
                type="button"
                onClick={() => onUseArea(selected.region)}
              >
                Use area in Trip form
              </button>
            )}
          </div>
        </>
      ) : (
        <p>Select a place to inspect its location or open directions.</p>
      )}
    </aside>
  );

  if (compactFilters) {
    return (
      <section
        className="discovery-panel discovery-panel--compact"
        aria-labelledby="discovery-title"
        id="discovery"
      >
        <h2 id="discovery-title" className="discovery-sr-only">
          Ask about a destination
        </h2>
        {(anchor || turns.length > 0) && (
          <div className="discovery-chat-bar">
            {anchor ? (
              <p className="discovery-context">
                Search context from your Trip selection: <strong>{anchor}</strong>
              </p>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="discovery-new-chat"
              disabled={busy || !turns.length}
              onClick={reset}
            >
              New conversation
            </button>
          </div>
        )}
        <div className="discovery-chat-scroll" ref={chatScrollRef}>
          {!turns.length && (
            <div className="discovery-welcome">
              <div className="discovery-assistant-bubble">
                <p className="discovery-answer">
                  Hi! Ask me any travel question or search for places. Matching places appear right
                  here. Choose View in Recommended to sync your search.
                </p>
              </div>
              <div className="discovery-chips" aria-label="Example questions">
                {examples.map((example) => (
                  <button
                    key={example}
                    type="button"
                    className="discovery-chip"
                    onClick={() => editQuestion(example)}
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}
          {turns.length > 0 && (
            <ol className="discovery-chat" aria-label="Your recent messages" aria-live="polite">
              {turns.map((turn) => (
                <li key={turn.id} className="discovery-turn">
                  {turn.query && <p className="discovery-user-bubble">{turn.query}</p>}
                  {turn.result && (
                    <div className="discovery-assistant-bubble">
                      <ResultReply
                        reply={turn.result}
                        compact
                        selected={selected?.id}
                        select={setSelected}
                        onSelectPlace={onSelectPlace}
                        placeActionLabel={placeActionLabel}
                        onOpenRecommended={
                          inheritedExclusions.every(
                            (value) =>
                              turn.result?.interpretedFilters.excludedAllergens?.includes(value) ||
                              (!sharedFilters && turn.released?.includes(value)),
                          )
                            ? onOpenRecommended
                            : undefined
                        }
                      />
                    </div>
                  )}
                  {turn.error && (
                    <p role="alert" className="error">
                      {turn.error}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
          {busy && (
            <p role="status" className="discovery-typing">
              Looking for relevant sources and places…
            </p>
          )}
          {error && !turns.some((turn) => turn.error === error) && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {mapSelectionCard}
        </div>
        <div className="discovery-chat-dock">
          <form className="discovery-composer" onSubmit={send}>
            <label
              htmlFor="discovery-query"
              className={
                latest?.requiresClarification ? 'discovery-clarify-label' : 'discovery-sr-only'
              }
            >
              {latest?.requiresClarification ? 'Reply to continue' : 'Natural-language search'}
            </label>
            <div className="discovery-composer-row">
              <input
                id="discovery-query"
                placeholder={
                  latest?.requiresClarification ? 'Reply to continue…' : 'Message Trip Assistant…'
                }
                maxLength={500}
                value={question}
                onChange={(event) => editQuestion(event.target.value)}
              />
              <button
                className="discovery-send-btn"
                aria-label="Ask"
                disabled={busy || !question.trim()}
                type="submit"
              >
                <img src={sendIcon} alt="" />
              </button>
            </div>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="panel discovery-panel" aria-labelledby="discovery-title" id="discovery">
      <div className="section-title">
        <div>
          <p className="eyebrow">ViVu · Explore</p>
          <h2 id="discovery-title">Ask about a destination</h2>
        </div>
        <button type="button" className="text" disabled={busy || !turns.length} onClick={reset}>
          New conversation
        </button>
      </div>
      {anchor && (
        <p className="discovery-context">
          Search context from your Trip selection: <strong>{anchor}</strong>
        </p>
      )}
      {!turns.length && (
        <div className="discovery-welcome">
          <div className="discovery-chips" aria-label="Example questions">
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                className="discovery-chip"
                onClick={() => editQuestion(example)}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}
      {turns.length > 0 && (
        <div className="discovery-layout">
          <ol className="discovery-chat" aria-label="Your recent messages" aria-live="polite">
            {turns.map((turn) => (
              <li key={turn.id} className="discovery-turn">
                {turn.query && <p className="discovery-user-bubble">{turn.query}</p>}
                {turn.result && (
                  <div className="discovery-assistant-bubble">
                    <ResultReply
                      reply={turn.result}
                      compact={false}
                      selected={selected?.id}
                      select={setSelected}
                      onSelectPlace={onSelectPlace}
                      placeActionLabel={placeActionLabel}
                      onOpenRecommended={onOpenRecommended}
                    />
                  </div>
                )}
                {turn.error && (
                  <p role="alert" className="error">
                    {turn.error}
                  </p>
                )}
              </li>
            ))}
          </ol>
          {mapSelectionCard}
        </div>
      )}
      {busy && <p role="status">Looking for relevant sources and places…</p>}
      {error && !turns.some((turn) => turn.error === error) && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <FilterForm
        value={filters}
        update={(next) => {
          bumpRevision();
          setFilters(next);
        }}
        busy={busy}
        submit={submitFilters}
        awaiting={latest?.requiresClarification ?? false}
        open={filtersOpen}
        onToggle={() => setFiltersOpen((current) => !current)}
      />
      <form className="discovery-question-form" onSubmit={send}>
        <label htmlFor="discovery-query">
          {latest?.requiresClarification ? 'Reply to continue' : 'Natural-language search'}
        </label>
        <div className="actions">
          <input
            id="discovery-query"
            placeholder="Ask a travel question or search for places…"
            maxLength={500}
            value={question}
            onChange={(event) => editQuestion(event.target.value)}
          />
          <button disabled={busy || !question.trim()} type="submit">
            Ask
          </button>
        </div>
      </form>
    </section>
  );
}
