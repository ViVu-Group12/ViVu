import { MenuWarning } from './MenuWarning';
import { useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { api } from '../api';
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
  'Tìm chỗ đi dạo nhẹ nhàng ở Đà Nẵng',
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
}: {
  value: Filters;
  update: (next: Filters) => void;
  busy: boolean;
  submit: (event: FormEvent) => void;
  awaiting: SearchResult['requiresClarification'];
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
    <details className="discovery-filters" open>
      <summary>Editable filters</summary>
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
}: {
  place: SearchItem;
  selected: boolean;
  select: (place: SearchItem) => void;
}) {
  return (
    <li className={'discovery-card' + (place.provider === 'GOOGLE' ? ' discovery-google' : '')}>
      {place.provider === 'GOOGLE' && (
        <small translate="no" className="google-attribution">
          Google Maps
        </small>
      )}
      <h4>{place.name}</h4>
      <MenuWarning profile={place.menuAllergy} />
      <p>{place.address ?? place.region}</p>
      {place.match === 'UNVERIFIED' && (
        <small className="discovery-unknown">Unverified · {place.unknown.join(', ')}</small>
      )}
      <div className="discovery-links">
        {place.evidence.map((source) => (
          <a key={source.sourceId} href={safeUrl(source.url)} target="_blank" rel="noreferrer">
            {source.title}
          </a>
        ))}
        {place.mapsUrl && (
          <button
            type="button"
            className="secondary"
            aria-pressed={selected}
            onClick={() => select(place)}
          >
            {selected ? 'Selected on map' : 'Select on map'}
          </button>
        )}
      </div>
    </li>
  );
}

function ResultBlock({
  block,
  items,
  selected,
  select,
}: {
  block: Block;
  items: Map<string, SearchItem>;
  selected: string | undefined;
  select: (place: SearchItem) => void;
}) {
  switch (block.type) {
    case 'places':
      return (
        <section
          className="discovery-group"
          aria-label={block.interest ? interests[block.interest] : 'Places'}
        >
          {block.interest && <h3>{interests[block.interest]}</h3>}
          <ul className="discovery-cards">
            {block.ids.map((id) => {
              const place = items.get(id);
              return (
                place && (
                  <PlaceCard key={id} place={place} selected={selected === id} select={select} />
                )
              );
            })}
          </ul>
        </section>
      );
    case 'sources':
      return (
        <section className="discovery-group">
          <h3>Local knowledge</h3>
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
      return <p>{block.text}</p>;
  }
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
  sharedFilters,
  onSharedFiltersChange,
  onAiResult,
  stateRevisionRef,
  onBumpRevision,
}: {
  anchor: string;
  onUseArea: (region: string) => void;
  initialQuestion?: string;
  sharedFilters?: Filters;
  onSharedFiltersChange?: (next: Filters, options?: { fromAi?: boolean }) => void;
  onAiResult?: (
    result: SearchResult | null,
    meta: { filters: Filters; failed?: boolean; errorMessage?: string },
  ) => void;
  stateRevisionRef?: MutableRefObject<number>;
  onBumpRevision?: () => number;
}) {
  const [question, setQuestion] = useState(() => initialQuestion.slice(0, 500));
  const [latest, setLatest] = useState<SearchResult>();
  const [localFilters, setLocalFilters] = useState<Filters>({});
  const filters = sharedFilters ?? localFilters;
  const setFilters = (next: Filters, fromAi = false) => {
    if (onSharedFiltersChange) onSharedFiltersChange(next, { fromAi });
    else setLocalFilters(next);
  };
  const [thread, setThread] = useState<string[]>([]);
  const [selected, setSelected] = useState<SearchItem>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [allergenReview, setAllergenReview] = useState(false);
  const localRevisionRef = useRef(0);
  const activeRevisionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const readRevision = () => (stateRevisionRef ?? localRevisionRef).current;
  const bumpRevision = () => {
    if (onBumpRevision) return onBumpRevision();
    localRevisionRef.current += 1;
    return localRevisionRef.current;
  };
  const items = new Map(latest?.items.map((item) => [item.id, item]) ?? []);

  async function search(request: SearchRequest) {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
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
      const next: SearchResult = { ...raw, items: dedupeSearchItems(raw.items) };
      setLatest(next);
      setFilters(next.interpretedFilters, true);
      setAllergenReview(
        next.blocks.some((block) => block.type === 'question' && block.field === 'allergen'),
      );
      setSelected((current) =>
        next.status === 'information' || next.requiresClarification
          ? current
          : next.items.find((item) => current?.id === item.id),
      );
      if (request.query) {
        setThread((previous) => [...previous.slice(-2), request.query!]);
        setQuestion('');
      }
      const noticeMessage = next.blocks.find((block) => block.type === 'notice')?.text;
      onAiResult?.(next, {
        filters: next.interpretedFilters,
        failed: next.status === 'unavailable',
        ...(next.status === 'unavailable' && noticeMessage ? { errorMessage: noticeMessage } : {}),
      });
    } catch (err) {
      if (controller.signal.aborted || requestRevision !== readRevision()) return;
      const message = err instanceof Error ? err.message : 'Discovery request failed.';
      setLatest(undefined);
      setError(message);
      onAiResult?.(null, { filters, failed: true, errorMessage: message });
    } finally {
      if (activeRevisionRef.current === requestRevision) setBusy(false);
    }
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const query = question.trim();
    if (!query) return;
    const previousQuery = thread.join('\n').slice(-500) || undefined;
    const confirmedFilters = cleanFilters(filters);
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
    setThread([]);
    setFilters({}, false);
    setLatest(undefined);
    setSelected(undefined);
    setQuestion('');
    setAllergenReview(false);
    setError('');
    setBusy(false);
    onAiResult?.(null, { filters: {} });
  }

  const embed = selected ? embedPlace(selected) : undefined;
  const activeFilterSummary = latest
    ? describeActiveFilters(fromNaturalFilters(latest.interpretedFilters))
    : [];
  return (
    <section className="panel discovery-panel" aria-labelledby="discovery-title" id="discovery">
      <div className="section-title">
        <div>
          <p className="eyebrow">ViVu · Explore</p>
          <h2 id="discovery-title">Ask about a destination</h2>
        </div>
        <button type="button" className="text" disabled={busy || !thread.length} onClick={reset}>
          New conversation
        </button>
      </div>
      {anchor && (
        <p>
          Search context from your Trip selection: <strong>{anchor}</strong>
        </p>
      )}
      {thread.length > 0 && (
        <ol className="discovery-thread" aria-label="Your recent messages">
          {thread.map((entry, index) => (
            <li key={index}>{entry}</li>
          ))}
        </ol>
      )}
      <form className="discovery-question-form" onSubmit={send}>
        <label htmlFor="discovery-query">
          {latest?.requiresClarification ? 'Reply to continue' : 'Natural-language search'}
        </label>
        <div className="actions">
          <input
            id="discovery-query"
            placeholder="Ask about food, culture, scenery or a place"
            maxLength={500}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <button disabled={busy || !question.trim()} type="submit">
            Ask
          </button>
        </div>
      </form>
      {!thread.length && (
        <div className="discovery-chips" aria-label="Example questions">
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              className="discovery-chip"
              onClick={() => setQuestion(example)}
            >
              {example}
            </button>
          ))}
        </div>
      )}
      <FilterForm
        value={filters}
        update={(next) => {
          bumpRevision();
          setFilters(next, false);
        }}
        busy={busy}
        submit={submitFilters}
        awaiting={latest?.requiresClarification ?? false}
      />
      {busy && <p role="status">Looking for relevant sources and places…</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {latest && (
        <div className="discovery-layout">
          <div aria-live="polite">
            <h3>{labels[latest.status]}</h3>
            {activeFilterSummary.length > 0 && (
              <p className="discovery-unknown">Filters used: {activeFilterSummary.join(' · ')}</p>
            )}
            {latest.status === 'no_matches' && (
              <p>Try another area or edit the filters. Known conflicts remain excluded.</p>
            )}
            {latest.blocks.map((block, index) => (
              <ResultBlock
                key={index}
                block={block}
                items={items}
                selected={selected?.id}
                select={setSelected}
              />
            ))}
            {latest.warnings.map((warning) => (
              <p key={warning} className="discovery-unknown">
                {warning}
              </p>
            ))}
          </div>
          {(selected || latest.items.some((place) => place.mapsUrl)) && (
            <aside aria-label="Map selection" className="discovery-selection-map">
              <h3>Map selection</h3>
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
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => onUseArea(selected.region)}
                    >
                      Use area in Trip form
                    </button>
                  </div>
                </>
              ) : (
                <p>Select a place to inspect its location or open directions.</p>
              )}
            </aside>
          )}
        </div>
      )}
    </section>
  );
}
