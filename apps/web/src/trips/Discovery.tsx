import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from './TripAssistant';
import { Discovery as NaturalDiscovery } from '../discovery/Discovery';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiFailure } from '../api';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import type { CatalogPlace } from '../explore/ExploreDiscoveryPanel';
import type { DemoPlace } from '../explore/demoPlaces';
import {
  emptySharedFilters,
  fromNaturalFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from '../explore/sharedDiscoveryState';
import { CatalogReviews } from '../reviews/CatalogReviews';
import type { SearchResult } from '../../../api/src/discovery/types';
import {
  catalogKindLabel,
  catalogPlacePhoto,
  catalogPriceLabel,
  catalogRatingLabel,
  catalogSourceDate,
  safePhoneHref,
  safeWebsiteHref,
  type CatalogContacts,
} from './destinations';
import { useFeatureNotice } from './futureFeature';
import searchIcon from '../assets/traveler/a585e.svg';

function isCatalogPlace(value: unknown): value is CatalogPlace {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    typeof (value as CatalogPlace).id === 'string' &&
    typeof (value as CatalogPlace).name === 'string' &&
    typeof (value as CatalogPlace).region === 'string'
  );
}

type Props = {
  onDetails: (place: CatalogPlace) => void;
  onExplore: () => void;
  onItinerary: () => void;
  onAdd: (place: CatalogPlace) => void;
  onExpired?: () => void;
  tripTitle?: string;
  tripDestination?: string;
  tripDays?: number;
  tripTimezone?: string;
  activityCount?: number;
  initialQuery?: string;
  queryContext?: string;
  onSelectPlace?: (place: SelectedPlace) => void;
  onAddPlace?: (
    place: Pick<SelectedPlace, 'name'> & Partial<Pick<SelectedPlace, 'lat' | 'lng'>>,
  ) => void;
};
export function Destinations({ onDetails, onExplore, onExpired, initialQuery = '' }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [region, setRegion] = useState('All Regions');
  const [regions, setRegions] = useState<string[]>([]);
  const [items, setItems] = useState<CatalogPlace[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void api<{ items?: unknown[] }>('/v1/discovery/regions', { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const next = Array.isArray(data?.items)
          ? data.items.filter((entry): entry is string => typeof entry === 'string')
          : [];
        setRegions(next);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 401) onExpired?.();
      });
    return () => controller.abort();
  }, [onExpired, retryCount]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    const params = new URLSearchParams({ page: '1', pageSize: '24' });
    const trimmed = query.trim();
    if (trimmed) params.set('q', trimmed);
    if (region !== 'All Regions') params.set('region', region);
    void api<{ items?: unknown[]; total?: number }>(`/v1/discovery/records?${params}`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        const next = Array.isArray(data?.items) ? data.items.filter(isCatalogPlace) : [];
        setItems(next);
        setTotal(typeof data?.total === 'number' ? data.total : next.length);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 401) {
          onExpired?.();
          return;
        }
        setStatus('error');
      });
    return () => controller.abort();
  }, [query, region, onExpired, retryCount]);

  const filterRegions = ['All Regions', ...regions];
  return (
    <main className="planner-page destinations-page">
      <div className="planner-page-heading">
        <div>
          <h1>Curated Vietnam Destinations</h1>
          <p>Explore verified places, local food and stays ready for your trip map.</p>
        </div>
        <label className="destination-search">
          <img src={searchIcon} alt="" />
          <input
            type="search"
            aria-label="Search destinations"
            placeholder="Search cities, beaches, heritage…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="destination-filters">
        {filterRegions.map((name) => (
          <button
            key={name}
            type="button"
            className={region === name ? 'selected' : ''}
            aria-pressed={region === name}
            onClick={() => setRegion(name)}
          >
            {name}
          </button>
        ))}
        <span>
          {status === 'loading'
            ? 'Loading destinations…'
            : total > items.length
              ? `Showing ${items.length} of ${total} destinations`
              : `Showing ${items.length} destinations`}
        </span>
      </div>
      {status === 'error' && (
        <div className="planner-error" role="alert">
          Could not load catalog destinations.
          <button
            type="button"
            className="planner-secondary"
            onClick={() => setRetryCount((n) => n + 1)}
          >
            Try again
          </button>
        </div>
      )}
      <div className="destination-grid">
        {items.map((place, index) => (
          <article key={place.id} className="destination-card">
            <div className="destination-cover">
              <img src={catalogPlacePhoto(place, index)} alt="" />
              <span>{catalogKindLabel(place.kind)}</span>
            </div>
            <div className="destination-copy">
              <div>
                <h2>{place.name}</h2>
                <span className="destination-rating">
                  <img src={ratingStar} alt="" /> {catalogRatingLabel(place.rating)}
                </span>
              </div>
              <p>
                {place.address} · {place.region}
              </p>
              <div>
                <small>{catalogPriceLabel(place.indicativePrice)}</small>
                <button
                  type="button"
                  className="planner-secondary"
                  onClick={() => onDetails(place)}
                >
                  Details
                </button>
                <button type="button" className="planner-primary" onClick={onExplore}>
                  Explore Map
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {status === 'ready' && !items.length && (
        <div className="planner-empty">
          <h2>No destinations match</h2>
          <button
            type="button"
            className="planner-outline"
            onClick={() => {
              setQuery('');
              setRegion('All Regions');
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </main>
  );
}
export function Explore({
  onItinerary,
  tripTitle = 'Explore Vietnam',
  tripDestination = 'Vietnam',
  tripDays,
  tripTimezone,
  activityCount,
  initialQuery = '',
  queryContext,
  onSelectPlace,
  onAddPlace,
  discoveryAnchor = '',
  onUseDiscoveryArea,
}: Props & {
  discoveryAnchor?: string;
  onUseDiscoveryArea?: (area: string) => void;
}) {
  const [mode, setMode] = useState<'collapsed' | 'search' | 'catalog'>('collapsed');
  const expanded = mode === 'catalog';
  const [goongDetails, setGoongDetails] = useState<SelectedPlace | null>(null);
  const [fromSearch, setFromSearch] = useState(false);
  const toggleLabel =
    mode === 'collapsed'
      ? 'Expand places panel'
      : expanded
        ? 'Collapse places panel'
        : 'Filters & place details';
  const nextMode = mode === 'collapsed' ? 'search' : expanded ? 'collapsed' : 'catalog';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [catalogOpened, setCatalogOpened] = useState(false);
  const [places, setPlaces] = useState<CatalogPlace[]>([]);
  const [sharedFilters, setSharedFilters] = useState<SharedDiscoveryFilters>(() => ({
    ...emptySharedFilters(),
    q: initialQuery,
  }));
  const [activeSource, setActiveSource] = useState<'catalog' | 'ai'>('catalog');
  const [aiResult, setAiResult] = useState<SearchResult | null>(null);
  const [aiFailedMessage, setAiFailedMessage] = useState('');
  const stateRevisionRef = useRef(0);
  const bumpRevision = useCallback(() => {
    stateRevisionRef.current += 1;
    return stateRevisionRef.current;
  }, []);
  function openSearchDetails(place: SelectedPlace | DemoPlace) {
    setFromSearch(true);
    setCatalogOpened(true);
    setMode('catalog');
    setSelectedId('source' in place ? null : place.id);
    setGoongDetails('source' in place ? place : null);
  }

  function backToSearch() {
    setSelectedId(null);
    setGoongDetails(null);
    setFromSearch(false);
    setMode('search');
  }
  const header = (
    <TripMapHeader
      summary={{
        title: tripTitle,
        destination: tripDestination,
        dayCount: tripDays,
        timezone: tripTimezone,
        activityCount,
      }}
      activeView="recommended"
      onItinerary={onItinerary}
    />
  );
  const naturalFilters = toNaturalFilters(sharedFilters);
  return (
    <main className="discovery-map" aria-label="Explore map">
      <VietnamMap
        initialQuery={initialQuery || (tripDestination === 'Vietnam' ? '' : tripDestination)}
        resultCards
        categoryFiltersEnabled
        queryContext={queryContext}
        leftPadding={expanded ? 840 : mode === 'search' ? 448 : 0}
        showSearch={mode === 'search'}
        hideSidebar={mode !== 'search'}
        onPlaceDetails={openSearchDetails}
        onDemoDetails={openSearchDetails}
        onAddDemoPlace={onAddPlace}
        discoveryPins={expanded ? places : undefined}
        selectedPinId={expanded ? selectedId : null}
        onSelectPin={(id) => {
          setGoongDetails(null);
          setFromSearch(false);
          setSelectedId(id);
        }}
        onSelectPlace={onSelectPlace}
        onAddPlace={onAddPlace}
        header={header}
      />
      {catalogOpened && (
        <ExploreDiscoveryPanel
          hidden={!expanded}
          header={header}
          initialQuery={initialQuery}
          selectedId={selectedId}
          onSelect={(id) => {
            if (id === null && fromSearch) backToSearch();
            else setSelectedId(id);
          }}
          goongPlace={goongDetails}
          onAddPlace={onAddPlace}
          onPlaces={setPlaces}
          onClose={backToSearch}
          sharedFilters={sharedFilters}
          onSharedFiltersChange={(next) => {
            bumpRevision();
            setSharedFilters(next);
            setAiFailedMessage('');
            setActiveSource('catalog');
          }}
          activeSource={activeSource}
          aiResult={aiResult}
          aiFailedMessage={aiFailedMessage}
          onUseArea={onUseDiscoveryArea}
        />
      )}
      <button
        type="button"
        className={`explore-expand-launcher explore-stage-${mode}`}
        aria-expanded={mode !== 'collapsed'}
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={() => {
          setGoongDetails(null);
          if (fromSearch) setSelectedId(null);
          setFromSearch(false);
          if (nextMode === 'catalog') setCatalogOpened(true);
          setMode(nextMode);
        }}
      >
        <img src={collapseArrow} alt="" />
      </button>
      <TripAssistant context={tripDays ? `${tripTitle} · ${tripDays} Days` : tripTitle}>
        <NaturalDiscovery
          key={discoveryAnchor}
          anchor={discoveryAnchor}
          initialQuestion={initialQuery}
          onUseArea={(area) => onUseDiscoveryArea?.(area)}
          sharedFilters={naturalFilters}
          onSharedFiltersChange={(next, options) => {
            setSharedFilters(fromNaturalFilters(next));
            if (!options?.fromAi) {
              setAiFailedMessage('');
            }
          }}
          onAiResult={(result, meta) => {
            setSharedFilters(fromNaturalFilters(meta.filters));
            if (meta.failed) {
              setAiFailedMessage(meta.errorMessage || 'Discovery request failed.');
              setAiResult(result);
              setActiveSource('ai');
            } else if (result) {
              setAiFailedMessage('');
              setAiResult(result);
              setActiveSource('ai');
            } else {
              setAiFailedMessage('');
              setAiResult(null);
              setActiveSource('catalog');
            }
          }}
          stateRevisionRef={stateRevisionRef}
          onBumpRevision={bumpRevision}
        />
      </TripAssistant>
    </main>
  );
}
export function PlaceDetail({
  placeId,
  initialPlace,
  onExplore,
  onAdd,
  onDetails,
  onExpired,
}: {
  placeId: string;
  initialPlace?: CatalogPlace | null;
  onDetails: (place: CatalogPlace) => void;
  onExplore: () => void;
  onAdd: (place: CatalogPlace) => void;
  onExpired?: () => void;
}) {
  const showFeature = useFeatureNotice();
  const [place, setPlace] = useState<CatalogPlace | null>(initialPlace ?? null);
  const [detailState, setDetailState] = useState<'loading' | 'ready' | 'error'>(
    initialPlace ? 'ready' : 'loading',
  );
  const [contacts, setContacts] = useState<CatalogContacts | null>(null);
  const [contactsState, setContactsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [nearby, setNearby] = useState<CatalogPlace[]>([]);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setPlace(initialPlace && initialPlace.id === placeId ? initialPlace : null);
    setDetailState(initialPlace && initialPlace.id === placeId ? 'ready' : 'loading');
    setContacts(null);
    setContactsState('loading');
  }, [placeId, initialPlace]);

  useEffect(() => {
    if (!placeId) {
      setDetailState('error');
      setContactsState('error');
      return;
    }
    const controller = new AbortController();
    const encoded = encodeURIComponent(placeId);

    void api<unknown>(`/v1/discovery/${encoded}`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (isCatalogPlace(data)) {
          setPlace(data);
          setDetailState('ready');
        } else {
          setDetailState((prev) => (prev === 'ready' ? 'ready' : 'error'));
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 401) {
          onExpired?.();
          return;
        }
        setDetailState((prev) => (prev === 'ready' ? 'ready' : 'error'));
      });

    void api<CatalogContacts>(`/v1/discovery/${encoded}/contacts`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setContacts({
          recordId: typeof data?.recordId === 'string' ? data.recordId : placeId,
          website: safeWebsiteHref(data?.website),
          phone: safePhoneHref(data?.phone),
          evidence: Array.isArray(data?.evidence) ? data.evidence : [],
        });
        setContactsState('ready');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 401) {
          onExpired?.();
          return;
        }
        setContactsState('error');
      });

    void api<{ items?: unknown[] }>('/v1/discovery/records?page=1&pageSize=4', {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        const list = Array.isArray(data?.items)
          ? data.items.filter(isCatalogPlace).filter((item) => item.id !== placeId)
          : [];
        setNearby(list.slice(0, 3));
      })
      .catch(() => {
        if (!controller.signal.aborted) setNearby([]);
      });

    return () => controller.abort();
  }, [placeId, onExpired, retryCount]);

  const verifiedWebsite = contacts ? safeWebsiteHref(contacts.website) : null;
  const verifiedPhone = contacts ? safePhoneHref(contacts.phone) : null;
  const evidence = contacts?.evidence?.length ? contacts.evidence : (place?.evidence ?? []);

  return (
    <main className="planner-page place-detail-page">
      <div className="place-detail-toolbar">
        <button type="button" className="planner-back" onClick={onExplore}>
          ← Back to Explore Map{place ? ` · ${place.region}` : ''}
        </button>
        <div>
          <button
            type="button"
            className="planner-secondary"
            onClick={() => showFeature('saved')}
          >
            ♡ Save
          </button>
        </div>
      </div>
      {detailState === 'loading' && !place ? (
        <div className="planner-surface" role="status">
          Loading place details…
        </div>
      ) : !place ? (
        <div className="planner-empty">
          <h2>Place unavailable</h2>
          <p>This destination could not be loaded or is no longer available.</p>
          <button
            type="button"
            className="planner-outline"
            onClick={() => setRetryCount((n) => n + 1)}
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="place-detail-grid">
          <div>
            <section className="place-banner">
              <img src={catalogPlacePhoto(place)} alt="" />
              <div>
                <h1>{place.name}</h1>
                <p>
                  {place.region} · {catalogKindLabel(place.kind)}
                </p>
              </div>
              <span>
                <img src={ratingStar} alt="" /> {catalogRatingLabel(place.rating)}
              </span>
            </section>
            <section className="planner-surface">
              <h2>About this destination</h2>
              <p>{place.address}</p>
              <div className="place-facts">
                {[
                  ['Category', catalogKindLabel(place.kind)],
                  ['Region', place.region],
                  ['Indicative price', catalogPriceLabel(place.indicativePrice)],
                  ['Source updated', catalogSourceDate(place.updatedAt)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <span>{value}</span>
                  </div>
                ))}
              </div>
              {evidence.length > 0 && (
                <div className="place-evidence">
                  <small>Verified source</small>
                  {evidence.map((source) => {
                    const href = safeWebsiteHref(source.url);
                    if (!href) return null;
                    return (
                      <a
                        key={source.sourceId}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {source.sourceId.startsWith('curated:')
                          ? 'Official catalog source ↗'
                          : source.sourceId.startsWith('provider:')
                            ? 'Provider listing source ↗'
                            : 'Catalog source ↗'}
                      </a>
                    );
                  })}
                </div>
              )}
            </section>
            <section className="planner-surface">
              <h2>Traveler Reviews</h2>
              <CatalogReviews recordId={place.id} recordName={place.name} />
            </section>
          </div>
          <aside>
            <section className="planner-surface" aria-label="Official Venue Contact">
              <h2>Official Venue Contact</h2>
              {contactsState === 'loading' ? (
                <p role="status">Loading verified contact details…</p>
              ) : contactsState === 'error' ? (
                <div>
                  <p role="alert">Could not load verified contact details.</p>
                  <button
                    type="button"
                    className="planner-outline"
                    onClick={() => setRetryCount((n) => n + 1)}
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  {(verifiedWebsite || verifiedPhone) && (
                    <div className="place-contact">
                      {verifiedWebsite && (
                        <a
                          className="planner-outline place-contact-link"
                          href={verifiedWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Visit Website ↗
                        </a>
                      )}
                      {verifiedPhone && (
                        <a
                          className="planner-secondary place-contact-link"
                          href={`tel:${verifiedPhone}`}
                        >
                          Call Venue · {verifiedPhone}
                        </a>
                      )}
                    </div>
                  )}
                  {!verifiedWebsite && (
                    <p className="place-contact-empty">No verified website available.</p>
                  )}
                  {!verifiedPhone && (
                    <p className="place-contact-empty">No verified phone number available.</p>
                  )}
                </>
              )}
            </section>
            <section className="planner-surface">
              <h2>Add to Your Trip</h2>
              <p>Choose a saved trip, then confirm its activity details.</p>
              <button type="button" className="planner-primary" onClick={() => onAdd(place)}>
                + Add to Day 1 Itinerary
              </button>
            </section>
            {nearby.length > 0 && (
              <section className="planner-surface">
                <h2>More in Catalog</h2>
                {nearby.map((p) => (
                  <button
                    type="button"
                    className="place-nearby"
                    key={p.id}
                    onClick={() => onDetails(p)}
                  >
                    <span>{p.name}</span>
                    <small>
                      <img src={ratingStar} alt="" /> {catalogRatingLabel(p.rating)}
                    </small>
                  </button>
                ))}
              </section>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
