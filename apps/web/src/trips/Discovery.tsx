import { useCallback, useEffect, useRef, useState } from 'react';
import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from './TripAssistant';
import { Discovery as NaturalDiscovery } from '../discovery/Discovery';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import type { CatalogPlace } from '../explore/ExploreDiscoveryPanel';
import type { DemoPlace } from '../explore/demoPlaces';
import {
  emptySharedFilters,
  fromNaturalFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from '../explore/sharedDiscoveryState';
import type { SearchResult } from '../../../api/src/discovery/types';
import { useFeatureNotice } from './futureFeature';
import searchIcon from '../assets/traveler/a585e.svg';
import {
  catalogDateLabel,
  catalogKindLabel,
  catalogPhoto,
  catalogPriceLabel,
  fetchCatalogContacts,
  fetchCatalogDetail,
  fetchCatalogRecords,
  fetchCatalogRegions,
  fetchReviewSummariesMap,
  formatCatalogRating,
  safePhoneHref,
  safeWebsiteUrl,
} from './catalogDiscovery';
import type { CatalogContacts, CatalogRecord } from './catalogDiscovery';
import { CatalogReviews } from '../reviews/CatalogReviews';
import type { PublicReviewPage } from '../sprint3/types';

type Props = {
  onDetails: (place: CatalogRecord) => void;
  onExplore: () => void;
  onItinerary: () => void;
  onAdd: (place: CatalogRecord) => void;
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

const DESTINATIONS_PAGE_SIZE = 12;

export function Destinations({ onDetails, onExplore, onExpired, initialQuery = '' }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [region, setRegion] = useState('');
  const [page, setPage] = useState(1);
  const [regions, setRegions] = useState<string[]>([]);
  const [items, setItems] = useState<CatalogRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [reviews, setReviews] = useState<Record<string, PublicReviewPage>>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCatalogRegions(controller.signal, onExpired)
      .then((list) => {
        if (!controller.signal.aborted) setRegions(list);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRegions([]);
      });
    return () => controller.abort();
  }, [onExpired, retryCount]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    void fetchCatalogRecords(
      {
        q: query.trim() || undefined,
        region: region || undefined,
        page,
        pageSize: DESTINATIONS_PAGE_SIZE,
      },
      controller.signal,
      onExpired,
    )
      .then(async (result) => {
        if (controller.signal.aborted) return;
        setItems(result.items);
        setTotal(result.total);
        setStatus('ready');
        const map = await fetchReviewSummariesMap(result.items, controller.signal);
        if (!controller.signal.aborted) setReviews(map);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setItems([]);
          setTotal(0);
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [query, region, page, onExpired, retryCount]);

  const totalPages = Math.max(1, Math.ceil(total / DESTINATIONS_PAGE_SIZE));
  const regionOptions = region && !regions.includes(region) ? [region, ...regions] : regions;

  return (
    <main className="planner-page destinations-page">
      <div className="planner-page-heading">
        <div>
          <h1>Curated Vietnam Destinations</h1>
          <p>Explore verified places, local dishes, and stays across Vietnam.</p>
        </div>
        <label className="destination-search">
          <img src={searchIcon} alt="" />
          <input
            type="search"
            aria-label="Search destinations"
            placeholder="Search places, regions, addresses…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>
      <div className="destination-filters">
        <button
          className={region === '' ? 'selected' : ''}
          aria-pressed={region === ''}
          onClick={() => {
            setRegion('');
            setPage(1);
          }}
        >
          All Regions
        </button>
        {regionOptions.map((name) => (
          <button
            key={name}
            className={region === name ? 'selected' : ''}
            aria-pressed={region === name}
            onClick={() => {
              setRegion(name);
              setPage(1);
            }}
          >
            {name}
          </button>
        ))}
        <span>
          {status === 'ready'
            ? `Showing ${items.length} of ${total} ${total === 1 ? 'destination' : 'destinations'}`
            : 'Loading destinations…'}
        </span>
      </div>
      {status === 'loading' ? (
        <div className="destination-grid" role="status" aria-label="Loading destinations">
          {[0, 1, 2].map((index) => (
            <div key={index} className="planner-loading-card" />
          ))}
        </div>
      ) : status === 'error' ? (
        <div className="planner-error" role="alert">
          Could not load destinations right now.
          <button onClick={() => setRetryCount((count) => count + 1)}>Try again</button>
        </div>
      ) : items.length ? (
        <>
          <div className="destination-grid">
            {items.map((place, index) => {
              const summary = reviews[place.id];
              const ratingText = formatCatalogRating(
                summary?.averageRating ?? place.rating,
                summary?.count,
              );
              return (
                <article key={place.id} className="destination-card">
                  <div className="destination-cover">
                    <img src={catalogPhoto(place, index)} alt="" />
                    <span>{catalogKindLabel(place.kind)}</span>
                  </div>
                  <div className="destination-copy">
                    <div>
                      <h2>{place.name}</h2>
                      <span className="destination-rating">
                        <img src={ratingStar} alt="" /> {ratingText ?? 'No reviews yet'}
                      </span>
                    </div>
                    <p>
                      {place.address} · {place.region}
                    </p>
                    <div>
                      <small>{catalogPriceLabel(place.indicativePrice)}</small>
                      <button className="planner-secondary" onClick={() => onDetails(place)}>
                        Details
                      </button>
                      <button className="planner-primary" onClick={onExplore}>
                        Explore Map
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {total > DESTINATIONS_PAGE_SIZE && (
            <nav className="destination-pagination" aria-label="Destination pages">
              <button
                type="button"
                className="planner-secondary"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="planner-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="planner-empty">
          <h2>No destinations match</h2>
          {query || region ? (
            <button
              className="planner-outline"
              onClick={() => {
                setQuery('');
                setRegion('');
                setPage(1);
              }}
            >
              Clear filters
            </button>
          ) : (
            <p>Verified catalog destinations will appear here once published.</p>
          )}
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
  initialPlace?: CatalogRecord | null;
  onDetails: (place: CatalogRecord) => void;
  onExplore: () => void;
  onAdd: (place: CatalogRecord) => void;
  onExpired?: () => void;
}) {
  const showFeature = useFeatureNotice();
  const [detail, setDetail] = useState<CatalogRecord | null>(
    initialPlace && initialPlace.id === placeId ? initialPlace : null,
  );
  const [detailStatus, setDetailStatus] = useState<'loading' | 'ready' | 'error'>(
    initialPlace && initialPlace.id === placeId ? 'ready' : 'loading',
  );
  const [contacts, setContacts] = useState<CatalogContacts | null>(null);
  const [contactsStatus, setContactsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [nearby, setNearby] = useState<CatalogRecord[]>([]);
  const [reviewStats, setReviewStats] = useState<PublicReviewPage | null>(null);
  const [detailRetry, setDetailRetry] = useState(0);
  const [contactsRetry, setContactsRetry] = useState(0);

  useEffect(() => {
    setDetail(initialPlace && initialPlace.id === placeId ? initialPlace : null);
    setDetailStatus(initialPlace && initialPlace.id === placeId ? 'ready' : 'loading');
    setReviewStats(null);
  }, [placeId, initialPlace]);

  useEffect(() => {
    if (!placeId) {
      setDetailStatus('error');
      return;
    }
    const controller = new AbortController();
    void fetchCatalogDetail(placeId, controller.signal, onExpired)
      .then((record) => {
        if (controller.signal.aborted) return;
        setDetail(record);
        setDetailStatus('ready');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setDetailStatus((current) => (current === 'ready' ? 'ready' : 'error'));
      });
    return () => controller.abort();
  }, [placeId, onExpired, detailRetry]);

  useEffect(() => {
    if (!placeId) {
      setContacts(null);
      setContactsStatus('error');
      return;
    }
    const controller = new AbortController();
    setContactsStatus('loading');
    void fetchCatalogContacts(placeId, controller.signal, onExpired)
      .then((data) => {
        if (controller.signal.aborted) return;
        setContacts(data);
        setContactsStatus('ready');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setContacts(null);
        setContactsStatus('error');
      });
    return () => controller.abort();
  }, [placeId, onExpired, contactsRetry]);

  const placeRegion = detail?.region;
  useEffect(() => {
    if (!placeId) return;
    const controller = new AbortController();
    void fetchCatalogRecords(
      { region: placeRegion || undefined, page: 1, pageSize: 4 },
      controller.signal,
      onExpired,
    )
      .then((page) => {
        if (!controller.signal.aborted) {
          setNearby(page.items.filter((item) => item.id !== placeId).slice(0, 3));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setNearby([]);
      });
    return () => controller.abort();
  }, [placeId, placeRegion, onExpired]);

  if (!placeId || (!detail && detailStatus === 'loading')) {
    return (
      <main className="planner-page place-detail-page">
        <div className="place-detail-toolbar">
          <button className="planner-back" onClick={onExplore}>
            ← Back to Explore Map
          </button>
        </div>
        {!placeId ? (
          <div className="planner-empty">
            <h2>No destination selected</h2>
            <p>Choose a verified destination to view details and contacts.</p>
          </div>
        ) : (
          <p className="place-detail-status" role="status">
            Loading destination details…
          </p>
        )}
      </main>
    );
  }

  if (!detail) {
    return (
      <main className="planner-page place-detail-page">
        <div className="place-detail-toolbar">
          <button className="planner-back" onClick={onExplore}>
            ← Back to Explore Map
          </button>
        </div>
        <div className="planner-error" role="alert">
          This destination could not be loaded or is no longer available.
          <button onClick={() => setDetailRetry((count) => count + 1)}>Try again</button>
        </div>
      </main>
    );
  }

  const websiteHref = safeWebsiteUrl(contacts?.website);
  const phoneHref = safePhoneHref(contacts?.phone);
  const ratingText = formatCatalogRating(
    reviewStats?.averageRating ?? detail.rating,
    reviewStats?.count,
  );

  return (
    <main className="planner-page place-detail-page">
      <div className="place-detail-toolbar">
        <button className="planner-back" onClick={onExplore}>
          ← Back to Explore Map · {detail.region}
        </button>
        <div>
          <button className="planner-secondary" onClick={() => showFeature('saved')}>
            ♡ Save
          </button>
        </div>
      </div>
      <div className="place-detail-grid">
        <div>
          <section className="place-banner">
            <img src={catalogPhoto(detail)} alt="" />
            <div>
              <h1>{detail.name}</h1>
              <p>
                {detail.region} · {catalogKindLabel(detail.kind)}
              </p>
            </div>
            <span>
              <img src={ratingStar} alt="" /> {ratingText ?? 'No reviews yet'}
            </span>
          </section>
          <section className="planner-surface">
            <h2>About this destination</h2>
            <p>{detail.address}</p>
            <div className="place-facts">
              {[
                ['Visit type', catalogKindLabel(detail.kind)],
                ['Region', detail.region],
                ['Indicative price', catalogPriceLabel(detail.indicativePrice)],
                ['Source date', catalogDateLabel(detail.updatedAt)],
              ].map(([label, value]) => (
                <div key={label}>
                  <small>{label}</small>
                  <span>{value}</span>
                </div>
              ))}
            </div>
            <p className="place-safety-note">
              Ingredient and cross-contact information is unknown. Contact the venue directly
              regarding dietary requirements.
            </p>
            {detail.evidence.length > 0 && (
              <div className="place-sources">
                <small>Source</small>
                {detail.evidence.map((source) => (
                  <a
                    key={source.sourceId}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source.sourceId.startsWith('curated:')
                      ? 'Official catalog source'
                      : source.sourceId.startsWith('provider:')
                        ? 'Provider submitted listing'
                        : 'Geoapify · OpenStreetMap'}
                  </a>
                ))}
              </div>
            )}
          </section>
          <section className="planner-surface">
            <h2>Traveler Reviews</h2>
            <CatalogReviews
              recordId={detail.id}
              recordName={detail.name}
              onReviewPageChange={setReviewStats}
              onExpired={onExpired}
            />
          </section>
        </div>
        <aside>
          <section className="planner-surface">
            <h2>Official Venue Contact</h2>
            {contactsStatus === 'loading' ? (
              <p role="status">Loading verified contact details…</p>
            ) : contactsStatus === 'error' ? (
              <div className="place-contact-error">
                <p role="alert">Verified contact details could not be loaded.</p>
                <button
                  type="button"
                  className="planner-secondary"
                  onClick={() => setContactsRetry((count) => count + 1)}
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className="place-contact">
                  {websiteHref ? (
                    <a
                      className="planner-outline"
                      href={websiteHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Visit Website ↗
                    </a>
                  ) : (
                    <span className="place-contact-empty">No verified website available.</span>
                  )}
                  {phoneHref ? (
                    <a className="planner-secondary" href={phoneHref}>
                      Call Venue · {contacts?.phone}
                    </a>
                  ) : (
                    <span className="place-contact-empty">No verified phone number available.</span>
                  )}
                </div>
                <small>
                  {contacts?.evidence.length
                    ? 'Verified contact details from catalog records.'
                    : 'No verified contact source on record.'}
                </small>
              </>
            )}
          </section>
          <section className="planner-surface">
            <h2>Add to Your Trip</h2>
            <p>Choose a saved trip, then confirm its activity details.</p>
            <button className="planner-primary" onClick={() => onAdd(detail)}>
              + Add to Day 1 Itinerary
            </button>
          </section>
          <section className="planner-surface">
            <h2>Near You on Your Map</h2>
            {nearby.length ? (
              nearby.map((item) => (
                <button className="place-nearby" key={item.id} onClick={() => onDetails(item)}>
                  <span>{item.name}</span>
                  <small>{catalogPriceLabel(item.indicativePrice)}</small>
                </button>
              ))
            ) : (
              <p>No nearby catalog destinations loaded.</p>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
