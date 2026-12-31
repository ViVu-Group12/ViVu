import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../api';
import type { SelectedPlace } from '../map/goong';
import type { Kind, SearchResult } from '../../../api/src/discovery/types';
import danang from '../assets/planner/danang.png';
import halong from '../assets/planner/halong.png';
import hoian from '../assets/planner/hoian.png';
import { demoPlaces, matchDemoPlaces } from './demoPlaces';
import { CatalogReviews } from '../reviews/CatalogReviews';
import { DemoPlaceDetails } from './DemoPlaceDetails';
import {
  dedupeSearchItems,
  describeActiveFilters,
  emptySharedFilters,
  hasActiveSharedFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from './sharedDiscoveryState';
import './explore-panel.css';

export type CatalogPlace = {
  id: string;
  kind: keyof typeof kinds;
  name: string;
  region: string;
  address: string;
  lat: number;
  lng: number;
  indicativePrice: string | null;
  rating: number | null;
  updatedAt: string | null;
  websiteUrl: string | null;
  phone: string | null;
  evidence: { sourceId: string; url: string; observedAt: string | null }[];
};

const kinds = {
  DESTINATION: ['Destination', 'Điểm tham quan'],
  FOOD: ['Local food', 'Ẩm thực địa phương'],
  RESTAURANT: ['Restaurant', 'Nhà hàng'],
  HOTEL: ['Hotel', 'Khách sạn'],
} as const;

const allergens = {
  peanut: ['Peanut allergy', 'Dị ứng đậu phộng'],
  shellfish: ['Shellfish allergy', 'Dị ứng động vật có vỏ'],
  seafood: ['Seafood allergy', 'Dị ứng hải sản'],
  milk: ['Milk allergy', 'Dị ứng sữa'],
  gluten: ['Gluten intolerance', 'Không dung nạp gluten'],
  egg: ['Egg allergy', 'Dị ứng trứng'],
  soy: ['Soy allergy', 'Dị ứng đậu nành'],
  sesame: ['Sesame allergy', 'Dị ứng mè'],
} as const;

const endpoint = '/v1/discovery';
function sourceDate(value: string, language: number) {
  return new Intl.DateTimeFormat(language ? 'vi-VN' : 'en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
}
const pageSize = 4;
const regionalPhotos = new Map([
  ['Đà Nẵng', danang],
  ['Hạ Long', halong],
  ['Hội An', hoian],
]);

type Remote<T> = { state: 'loading' | 'error' } | { state: 'ready'; data: T };

function useCatalogData<T>(path: string | null, body?: string): [Remote<T>, () => void] {
  const requestKey = path && (body ?? path);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ path: string; retry: number; response: Remote<T> } | null>(
    null,
  );
  useEffect(() => {
    if (!path || !requestKey) return;
    const request = new AbortController();
    void api<T>(path, { signal: request.signal, ...(body ? { method: 'POST', body } : {}) })
      .then((data) => {
        if (!request.signal.aborted)
          setResult({ path: requestKey, retry, response: { state: 'ready', data } });
      })
      .catch(() => {
        if (!request.signal.aborted)
          setResult({ path: requestKey, retry, response: { state: 'error' } });
      });
    return () => request.abort();
  }, [path, body, requestKey, retry]);
  return [
    requestKey && result?.path === requestKey && result.retry === retry
      ? result.response
      : { state: 'loading' },
    () => setRetry((value) => value + 1),
  ];
}

function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter((value) => value !== item) : [...items, item];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const emptyRecords: CatalogPlace[] = [];

type Props = {
  header: ReactNode;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onPlaces: (places: CatalogPlace[]) => void;
  onClose?: () => void;
  initialQuery?: string;
  hidden?: boolean;
  goongPlace?: SelectedPlace | null;
  onAddPlace?: (place: { name: string; lat?: number; lng?: number }) => void;
  searchRevision?: number;
  sharedFilters?: SharedDiscoveryFilters;
  onSharedFiltersChange?: (next: SharedDiscoveryFilters) => void;
  activeSource?: 'catalog' | 'ai';
  aiResult?: SearchResult | null;
  aiFailedMessage?: string;
  onUseArea?: (region: string) => void;
};

export function ExploreDiscoveryPanel({
  header,
  selectedId,
  onSelect,
  onPlaces,
  onClose,
  initialQuery = '',
  hidden = false,
  goongPlace,
  onAddPlace,
  sharedFilters,
  searchRevision,
  onSharedFiltersChange,
  activeSource: source = 'catalog',
  aiResult: reply = null,
  aiFailedMessage: failure = '',
  onUseArea,
}: Props) {
  const [language, setLanguage] = useState(0);
  const tx = (en: string, vi: string) => (language ? vi : en);
  const [localFilters, setLocalFilters] = useState<SharedDiscoveryFilters>(() => ({
    ...emptySharedFilters(),
    q: initialQuery,
  }));
  const filters = sharedFilters ?? localFilters;
  const query = filters.q;
  const kind = filters.kinds;
  const excluded = filters.excludedAllergens;
  const region = filters.region;
  const price = filters.priceLimit;
  // The basic catalog endpoint cannot represent these constraints. Reuse
  // structured discovery for refinements so editing price never drops them.
  const structured =
    source === 'catalog' &&
    Boolean(
      filters.cuisineRegion ||
      filters.interests.length ||
      filters.placeTypes.length ||
      filters.requirements.length ||
      filters.preferences.length,
    );
  const [manual] = useCatalogData<SearchResult>(
    !hidden && structured ? '/discovery/search' : null,
    structured
      ? JSON.stringify({ mode: 'manual', confirmedFilters: toNaturalFilters(filters) })
      : undefined,
  );
  const activeSource = structured ? 'ai' : source;
  const aiResult = structured && manual.state === 'ready' ? manual.data : reply;
  const aiFailedMessage =
    structured && manual.state === 'error'
      ? tx('Search unavailable. Try again.', 'Không thể tìm kiếm. Hãy thử lại.')
      : failure;
  const [input, setInput] = useState(query);
  const [priceInput, setPriceInput] = useState(price);
  const [page, setPage] = useState(1);
  useEffect(() => {
    setInput(query);
  }, [query, searchRevision]);
  useEffect(() => {
    setPriceInput(price);
  }, [price, searchRevision]);
  useEffect(() => setPage(1), [searchRevision]);
  const updateFilters = (next: SharedDiscoveryFilters) => {
    setPage(1);
    if (onSharedFiltersChange) onSharedFiltersChange(next);
    else setLocalFilters(next);
  };
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const detailsButton = useRef<HTMLButtonElement | null>(null);
  const [regions, retryRegions] = useCatalogData<{ items: string[] }>(
    hidden ? null : endpoint + '/regions',
  );
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (query) params.set('q', query);
  if (kind.length) params.set('kind', kind.join(','));
  if (excluded.length) params.set('excludedAllergens', excluded.join(','));
  if (region) params.set('region', region);
  if (price) params.set('priceLimit', price);
  const [results, retryResults] = useCatalogData<{ items: CatalogPlace[]; total: number }>(
    hidden || activeSource !== 'catalog' ? null : endpoint + '/records?' + params,
  );
  const examples = useMemo(() => {
    if (activeSource !== 'catalog' || excluded.length || price || page !== 1) return [];
    return matchDemoPlaces(query).filter(
      (place) =>
        (!kind.length || kind.includes(place.kind)) && (!region || place.region === region),
    );
  }, [activeSource, excluded, kind, page, price, query, region]);
  const records = results.state === 'ready' ? results.data.items : emptyRecords;
  const aiItems = useMemo(
    () =>
      activeSource === 'ai' && aiResult && !aiFailedMessage
        ? dedupeSearchItems(aiResult.items).filter(
            (item) => kind.length < 2 || kind.includes(item.kind),
          )
        : [],
    [activeSource, aiFailedMessage, aiResult, kind],
  );
  const pins = useMemo(() => {
    if (activeSource === 'ai') {
      return aiItems
        .filter((item) => Boolean(item.point))
        .map((item) => ({
          id: item.id,
          kind: item.kind,
          name: item.name,
          region: item.region,
          address: item.address ?? item.region,
          lat: item.point!.lat,
          lng: item.point!.lng,
          indicativePrice: item.priceVnd !== undefined ? String(item.priceVnd) : null,
          rating: null,
          updatedAt: null,
          websiteUrl: null,
          phone: null,
          evidence: item.evidence.map((source) => ({
            sourceId: source.sourceId,
            url: source.url,
            observedAt: null,
          })),
        }));
    }
    return [
      ...examples.map((place) => ({
        ...place,
        indicativePrice: null,
        rating: null,
        updatedAt: null,
        websiteUrl: null,
        phone: null,
        evidence: [],
      })),
      ...records,
    ];
  }, [activeSource, aiItems, examples, records]);
  useEffect(() => onPlaces(pins), [pins, onPlaces]);
  const selectedExample = demoPlaces.find((place) => place.id === selectedId);
  const kindLabel = (place: CatalogPlace) => kinds[place.kind][language];
  const unknown = tx('No information available', 'Chưa có thông tin');
  const priceLabel = (place: CatalogPlace) =>
    place.indicativePrice === null
      ? tx('Price unknown', 'Chưa rõ giá')
      : new Intl.NumberFormat(language ? 'vi-VN' : 'en-VN').format(Number(place.indicativePrice)) +
        ' VND';

  useEffect(() => {
    if (selectedId || goongPlace) detailHeading.current?.focus({ preventScroll: true });
    else if (detailsButton.current?.isConnected) detailsButton.current.focus();
  }, [selectedId, goongPlace]);

  return (
    <div hidden={hidden} className="explore-panel-wrap explore-panel-wrap--expanded">
      <section
        className="explore-panel"
        aria-label={tx('Explore filters', 'Bộ lọc khám phá')}
        lang={language ? 'vi' : 'en'}
      >
        {header}
        <div className="explore-demo-toolbar">
          {onClose && (
            <button className="explore-back-btn" type="button" onClick={onClose}>
              {tx('Map search', 'Tìm trên bản đồ')}
            </button>
          )}
          <button
            className="explore-back-btn"
            type="button"
            onClick={() => setLanguage(language ? 0 : 1)}
          >
            {tx('Tiếng Việt', 'English')}
          </button>
        </div>
        <div hidden={Boolean(selectedId || goongPlace)} className="explore-catalog-list-view">
          <form
            className="explore-nl-form"
            onSubmit={(event) => {
              event.preventDefault();
              const nextQuery = input.trim();
              updateFilters({
                ...filters,
                q: nextQuery,
                terms: nextQuery
                  ? nextQuery
                      .split(',')
                      .map((item) => item.trim())
                      .filter(Boolean)
                  : [],
              });
            }}
          >
            <input
              type="search"
              aria-label={tx('Search places', 'Tìm địa điểm')}
              placeholder={tx('Search places…', 'Tìm địa điểm…')}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={200}
            />
            <button className="explore-nl-submit" type="submit">
              {tx('Search', 'Tìm kiếm')}
            </button>
          </form>
          <div className="explore-body explore-body--split">
            <aside className="explore-filter-column" aria-label={tx('Filters', 'Bộ lọc')}>
              <div className="explore-filter-group">
                <h3>{tx('Place type', 'Loại địa điểm')}</h3>
                <div className="explore-chip-row">
                  {Object.entries(kinds).map(([key, names]) => (
                    <button
                      type="button"
                      key={key}
                      aria-pressed={kind.includes(key as Kind)}
                      className={
                        kind.includes(key as Kind)
                          ? 'explore-chip explore-chip--active'
                          : 'explore-chip'
                      }
                      onClick={() => {
                        updateFilters({
                          ...filters,
                          kinds: toggle(kind, key as Kind),
                        });
                      }}
                    >
                      {names[language]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="explore-filter-group">
                <h3>{tx('Dietary & allergies', 'Chế độ ăn & dị ứng')}</h3>
                <div className="explore-chip-row">
                  {Object.entries(allergens).map(([key, names]) => (
                    <button
                      type="button"
                      key={key}
                      aria-pressed={excluded.includes(key)}
                      className={
                        excluded.includes(key)
                          ? 'explore-chip explore-chip--allergy-active'
                          : 'explore-chip'
                      }
                      onClick={() => {
                        updateFilters({
                          ...filters,
                          excludedAllergens: toggle(excluded, key),
                        });
                      }}
                    >
                      {names[language]}
                    </button>
                  ))}
                  {excluded
                    .filter((key) => !(key in allergens))
                    .map((key) => (
                      <button
                        type="button"
                        key={key}
                        aria-pressed={true}
                        className="explore-chip explore-chip--allergy-active"
                        onClick={() => {
                          updateFilters({
                            ...filters,
                            excludedAllergens: toggle(excluded, key),
                          });
                        }}
                      >
                        {key}
                      </button>
                    ))}
                </div>
              </div>
              <label className="explore-catalog-field">
                {tx('Region', 'Khu vực')}
                <select
                  value={region}
                  onChange={(event) => {
                    updateFilters({ ...filters, region: event.target.value });
                  }}
                >
                  <option value="">{tx('All regions', 'Tất cả khu vực')}</option>
                  {region &&
                    (regions.state !== 'ready' || !regions.data.items.includes(region)) && (
                      <option value={region}>{region}</option>
                    )}
                  {regions.state === 'ready' &&
                    regions.data.items.map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              {regions.state === 'error' && (
                <button type="button" className="explore-back-btn" onClick={retryRegions}>
                  {tx('Retry loading regions', 'Tải lại danh sách khu vực')}
                </button>
              )}
              <form
                className="explore-catalog-field"
                onSubmit={(event) => {
                  event.preventDefault();
                  updateFilters({ ...filters, priceLimit: priceInput.trim() });
                }}
              >
                <label>
                  {tx('Maximum price (VND)', 'Giá tối đa (VND)')}
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]+"
                    maxLength={15}
                    value={priceInput}
                    onChange={(event) => setPriceInput(event.target.value)}
                  />
                </label>
                <button className="explore-back-btn" type="submit">
                  {tx('Apply price', 'Áp dụng giá')}
                </button>
              </form>
              {hasActiveSharedFilters(filters) && (
                <button
                  type="button"
                  className="explore-clear-btn"
                  onClick={() => {
                    setInput('');
                    setPriceInput('');
                    updateFilters(emptySharedFilters());
                  }}
                >
                  {tx('Clear filters', 'Xóa bộ lọc')}
                </button>
              )}
            </aside>
            <div className="explore-results-column">
              {hasActiveSharedFilters(filters) && (
                <p className="explore-results-meta">
                  {tx('Active filters', 'Bộ lọc đang áp dụng')}:{' '}
                  {describeActiveFilters(filters, language).join(' · ')}
                </p>
              )}
              {structured && manual.state === 'loading' && (
                <p role="status">{tx('Searching…', 'Đang tìm…')}</p>
              )}
              {activeSource === 'ai' && aiFailedMessage && (
                <div className="explore-state-box explore-state-box--error" role="alert">
                  <p>{aiFailedMessage}</p>
                  <p>
                    {tx(
                      'Your filters remain editable. Submit a manual search to load catalog places.',
                      'Bộ lọc vẫn được giữ nguyên. Hãy bấm tìm kiếm thủ công để tải địa điểm từ catalog.',
                    )}
                  </p>
                </div>
              )}
              {activeSource === 'ai' && !aiFailedMessage && aiResult && (
                <>
                  {aiResult.blocks
                    .filter(
                      (block) =>
                        block.type === 'question' ||
                        block.type === 'notice' ||
                        block.type === 'answer',
                    )
                    .map((block, index) => (
                      <p className="explore-state-box" key={index}>
                        {block.text}
                      </p>
                    ))}
                  <p className="explore-results-meta" role="status">
                    {tx(
                      `Showing ${aiItems.length} search results`,
                      `Hiển thị ${aiItems.length} kết quả tìm kiếm`,
                    )}
                  </p>
                  {aiItems.length === 0 && !aiResult.requiresClarification && (
                    <p className="explore-state-box">
                      {excluded.length
                        ? tx(
                            'No results with verified ingredient and cross-contact information. These places cannot be confirmed to meet your allergy filters.',
                            'Không có kết quả với thông tin thành phần và tiếp xúc chéo đã xác minh. Chưa thể xác nhận địa điểm đáp ứng bộ lọc dị ứng.',
                          )
                        : tx(
                            'No places match these filters.',
                            'Không có địa điểm phù hợp với bộ lọc.',
                          )}
                    </p>
                  )}
                  <ul className="explore-card-list">
                    {aiItems.map((place) => (
                      <li className="explore-card" key={place.id}>
                        {regionalPhotos.has(place.region) ? (
                          <img
                            className="explore-card-thumb"
                            src={regionalPhotos.get(place.region)}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="explore-card-thumb explore-card-thumb--empty"
                          >
                            ⌖
                          </div>
                        )}
                        <div className="explore-card-body">
                          <div className="explore-card-top">
                            <span className="explore-kind-badge">
                              {kinds[place.kind][language]}
                            </span>
                            <span>
                              {place.region}
                              {place.provider === 'GOOGLE' ? ' · Google Maps (live)' : ''}
                            </span>
                          </div>
                          <h4>{place.name}</h4>
                          <p className="explore-card-address">{place.address ?? place.region}</p>
                          {place.match === 'UNVERIFIED' && (
                            <p className="explore-card-warning">
                              {tx('Unverified', 'Chưa xác minh')} · {place.unknown.join(', ')}
                            </p>
                          )}
                          {place.evidence.length > 0 && (
                            <p className="explore-card-warning">
                              {tx('Source', 'Nguồn')}: {place.evidence[0].title}
                            </p>
                          )}
                          <div className="explore-card-footer">
                            <strong className="explore-card-price">
                              {place.priceVnd !== undefined
                                ? new Intl.NumberFormat(language ? 'vi-VN' : 'en-VN').format(
                                    place.priceVnd,
                                  ) + ' VND'
                                : tx('Price unknown', 'Chưa rõ giá')}
                            </strong>
                            {UUID_RE.test(place.id) ? (
                              <button
                                type="button"
                                className="explore-details-btn"
                                aria-label={tx(
                                  `Details for ${place.name}`,
                                  `Chi tiết ${place.name}`,
                                )}
                                onClick={(event) => {
                                  detailsButton.current = event.currentTarget;
                                  onSelect(place.id);
                                }}
                              >
                                {tx('Details', 'Chi tiết')}
                              </button>
                            ) : (
                              <div className="explore-chip-row">
                                {onAddPlace && place.kind !== 'FOOD' && (
                                  <button
                                    type="button"
                                    className="explore-details-btn"
                                    onClick={() =>
                                      onAddPlace({
                                        name: place.name,
                                        ...(place.point
                                          ? { lat: place.point.lat, lng: place.point.lng }
                                          : {}),
                                      })
                                    }
                                  >
                                    {tx('Add to Trip', 'Thêm vào chuyến đi')}
                                  </button>
                                )}
                                {onUseArea && (
                                  <button
                                    type="button"
                                    className="explore-details-btn"
                                    onClick={() => onUseArea(place.region)}
                                  >
                                    {tx('Use area in Trip form', 'Dùng khu vực cho chuyến đi')}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {aiResult.warnings.map((warning) => (
                    <p key={warning} className="explore-card-warning">
                      {warning}
                    </p>
                  ))}
                </>
              )}
              {examples.length > 0 && (
                <>
                  <p className="explore-results-meta">
                    {tx('Demo places', 'Địa điểm mẫu')} · {examples.length}
                  </p>
                  <ul className="explore-card-list">
                    {examples.map((place) => (
                      <li className="explore-card" key={place.id}>
                        <img
                          className="explore-card-thumb"
                          src={place.photoUrls[0]}
                          alt=""
                          loading="lazy"
                        />
                        <div className="explore-card-body">
                          <div className="explore-card-top">
                            <span className="explore-kind-badge">
                              {kinds[place.kind][language]}
                            </span>
                            <span>{place.region}</span>
                          </div>
                          <h4>{place.name}</h4>
                          <p className="explore-card-address">{place.address}</p>
                          <div className="explore-card-footer">
                            <strong className="explore-card-price">{place.indicativePrice}</strong>
                            <button
                              type="button"
                              className="explore-details-btn"
                              onClick={(event) => {
                                detailsButton.current = event.currentTarget;
                                onSelect(place.id);
                              }}
                            >
                              {tx('Details', 'Chi tiết')}
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {activeSource === 'catalog' && results.state === 'loading' && (
                <p className="explore-state-box" role="status">
                  {tx('Loading places…', 'Đang tải địa điểm…')}
                </p>
              )}
              {activeSource === 'catalog' && results.state === 'error' && (
                <div className="explore-state-box explore-state-box--error">
                  <p role="alert">{tx('Could not load places.', 'Không thể tải địa điểm.')}</p>
                  <button className="explore-apply-btn" type="button" onClick={retryResults}>
                    {tx('Retry', 'Thử lại')}
                  </button>
                </div>
              )}
              {activeSource === 'catalog' && results.state === 'ready' && (
                <>
                  <p className="explore-results-meta" role="status">
                    {tx(
                      `Showing ${records.length} of ${results.data.total} places`,
                      `Hiển thị ${records.length}/${results.data.total} địa điểm`,
                    )}
                  </p>
                  {records.length === 0 && (
                    <p className="explore-state-box">
                      {excluded.length
                        ? tx(
                            'No results with verified ingredient and cross-contact information. These places cannot be confirmed to meet your allergy filters.',
                            'Không có kết quả với thông tin thành phần và tiếp xúc chéo đã xác minh. Chưa thể xác nhận địa điểm đáp ứng bộ lọc dị ứng.',
                          )
                        : tx(
                            'No places match these filters.',
                            'Không có địa điểm phù hợp với bộ lọc.',
                          )}
                    </p>
                  )}
                  <ul className="explore-card-list">
                    {records.map((place) => (
                      <li className="explore-card" key={place.id}>
                        {regionalPhotos.has(place.region) ? (
                          <img
                            className="explore-card-thumb"
                            src={regionalPhotos.get(place.region)}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="explore-card-thumb explore-card-thumb--empty"
                          >
                            ⌖
                          </div>
                        )}
                        <div className="explore-card-body">
                          <div className="explore-card-top">
                            <span className="explore-kind-badge">{kindLabel(place)}</span>
                            <span>{place.region}</span>
                          </div>
                          <h4>{place.name}</h4>
                          <p className="explore-card-address">{place.address}</p>
                          {place.evidence.length > 0 && (
                            <p className="explore-card-warning">
                              {tx('Source', 'Nguồn')}: {new URL(place.evidence[0].url).hostname} ·{' '}
                              {place.updatedAt
                                ? sourceDate(place.updatedAt, language)
                                : tx('Update date unknown', 'Chưa rõ ngày cập nhật')}
                            </p>
                          )}
                          <p className="explore-card-warning">
                            {tx('Ingredients / cross-contact', 'Thành phần / tiếp xúc chéo')}:{' '}
                            {unknown}
                          </p>
                          <div className="explore-card-footer">
                            <strong className="explore-card-price">{priceLabel(place)}</strong>
                            <button
                              type="button"
                              className="explore-details-btn"
                              aria-label={tx(`Details for ${place.name}`, `Chi tiết ${place.name}`)}
                              onClick={(event) => {
                                detailsButton.current = event.currentTarget;
                                onSelect(place.id);
                              }}
                            >
                              {tx('Details', 'Chi tiết')}
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {results.data.total > pageSize && (
                    <nav
                      className="explore-demo-toolbar"
                      aria-label={tx('Result pages', 'Trang kết quả')}
                    >
                      <button
                        className="explore-back-btn"
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                      >
                        {tx('Previous', 'Trang trước')}
                      </button>
                      <span>
                        {page} / {Math.ceil(results.data.total / pageSize)}
                      </span>
                      <button
                        className="explore-back-btn"
                        type="button"
                        disabled={page * pageSize >= results.data.total}
                        onClick={() => setPage(page + 1)}
                      >
                        {tx('Next', 'Trang sau')}
                      </button>
                    </nav>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        {goongPlace && (
          <div className="explore-detail">
            <div className="explore-detail-toolbar">
              <button className="explore-back-btn" type="button" onClick={onClose}>
                {tx('Back to results', 'Quay lại kết quả')}
              </button>
              {onAddPlace && (
                <button
                  className="planner-primary"
                  type="button"
                  onClick={() => onAddPlace(goongPlace)}
                >
                  {tx('Add to Trip', 'Thêm vào chuyến đi')}
                </button>
              )}
            </div>
            <h2 className="explore-detail-title" tabIndex={-1} ref={detailHeading}>
              {goongPlace.name}
            </h2>
            <p>{goongPlace.address}</p>
            <p>{goongPlace.category} · Goong</p>
            <p>
              {tx(
                'Prices, ratings and update times unavailable.',
                'Chưa có thông tin giá, đánh giá và thời điểm cập nhật.',
              )}
            </p>
            <p>
              {tx(
                'Ingredient and cross-contact information is unknown.',
                'Chưa rõ thông tin thành phần và tiếp xúc chéo.',
              )}
            </p>
            <PlaceContact language={language} />
            <p>
              <a
                href={`https://maps.goong.io/?pid=${encodeURIComponent(goongPlace.id)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {tx('Open in Goong Maps', 'Mở trong Goong Maps')}
              </a>
            </p>
          </div>
        )}
        {selectedExample && (
          <DemoPlaceDetails
            key={selectedExample.id}
            selectedRecord={selectedExample}
            language={language ? 'vi' : 'en'}
            heading={detailHeading}
            onBack={() => onSelect(null)}
            onAddPlace={onAddPlace}
          />
        )}
        {selectedId && !selectedExample && (
          <CatalogDetails
            key={selectedId}
            id={selectedId}
            onBack={() => onSelect(null)}
            language={language}
            heading={detailHeading}
          />
        )}
      </section>
    </div>
  );
}

function CatalogDetails({
  id,
  onBack,
  language,
  heading,
}: {
  id: string;
  onBack: () => void;
  language: number;
  heading: React.RefObject<HTMLHeadingElement>;
}) {
  const tx = (en: string, vi: string) => (language ? vi : en);
  const [result, retry] = useCatalogData<CatalogPlace>(endpoint + '/' + encodeURIComponent(id));
  const place = result.state === 'ready' ? result.data : null;
  useEffect(() => {
    heading.current?.focus();
  }, [result.state, heading]);
  return (
    <div className="explore-detail">
      <div className="explore-detail-toolbar">
        <button className="explore-back-btn" type="button" onClick={onBack}>
          {tx('Back to results', 'Quay lại kết quả')}
        </button>
        {place && <span className="explore-kind-badge">{kinds[place.kind][language]}</span>}
      </div>
      <h2 className="explore-detail-title" tabIndex={-1} ref={heading}>
        {place?.name ?? tx('Place details', 'Chi tiết địa điểm')}
      </h2>
      {result.state === 'loading' && (
        <p role="status">{tx('Loading details…', 'Đang tải chi tiết…')}</p>
      )}
      {result.state === 'error' && (
        <div className="explore-state-box explore-state-box--error">
          <p role="alert">
            {tx(
              'This place is unavailable or could not be loaded.',
              'Địa điểm không còn khả dụng hoặc không thể tải.',
            )}
          </p>
          <button type="button" className="explore-apply-btn" onClick={retry}>
            {tx('Retry', 'Thử lại')}
          </button>
        </div>
      )}
      {place && (
        <>
          <p className="explore-detail-meta">
            {place.region} · {place.address}
          </p>
          <dl className="explore-facts">
            <div>
              <dt>{tx('Indicative price', 'Giá tham khảo')}</dt>
              <dd>
                {place.indicativePrice === null
                  ? tx('Unknown', 'Chưa rõ')
                  : new Intl.NumberFormat(language ? 'vi-VN' : 'en-VN').format(
                      Number(place.indicativePrice),
                    ) + ' VND'}
              </dd>
            </div>
            <div>
              <dt>{tx('Rating', 'Đánh giá')}</dt>
              <dd>{place.rating ?? tx('Unknown', 'Chưa rõ')}</dd>
            </div>
            <div>
              <dt>{tx('Source date', 'Ngày đăng nguồn')}</dt>
              <dd>
                {place.updatedAt ? sourceDate(place.updatedAt, language) : tx('Unknown', 'Chưa rõ')}
              </dd>
            </div>
          </dl>
          <div className="explore-detail-section explore-safety-box">
            <h3>{tx('Ingredients & cross-contact', 'Thành phần & tiếp xúc chéo')}</h3>
            <p>
              {tx(
                'No information available. Contact the establishment directly about dietary requirements.',
                'Chưa có thông tin. Hãy liên hệ trực tiếp với cơ sở về yêu cầu ăn uống.',
              )}
            </p>
          </div>
          <PlaceContact language={language} website={place.websiteUrl} phone={place.phone} />
          <CatalogReviews recordId={place.id} recordName={place.name} />
          <div className="explore-detail-section">
            <h3>{tx('Source', 'Nguồn')}</h3>
            {place.evidence.map((source) => (
              <a key={source.sourceId} href={source.url} target="_blank" rel="noopener noreferrer">
                {source.sourceId.startsWith('curated:')
                  ? tx('Official catalog source', 'Nguồn catalog chính thức')
                  : 'Geoapify · OpenStreetMap'}
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function PlaceContact({
  language,
  website,
  phone,
}: {
  language: number;
  website?: string | null;
  phone?: string | null;
}) {
  const tx = (en: string, vi: string) => (language ? vi : en);
  return (
    <div className="explore-detail-section">
      <h3>{tx('Contact', 'Liên hệ')}</h3>
      <div className="explore-contact-links">
        {website ? (
          <a className="explore-link-btn" href={website} target="_blank" rel="noopener noreferrer">
            {tx('Open website', 'Mở website')}
          </a>
        ) : (
          <span className="explore-muted">
            {tx('No verified website.', 'Chưa có website đã xác minh.')}
          </span>
        )}
        {phone ? (
          <a className="explore-link-btn secondary" href={`tel:${phone}`}>
            {tx('Call', 'Gọi')} {phone}
          </a>
        ) : (
          <span className="explore-muted">
            {tx('No verified phone number.', 'Chưa có số điện thoại đã xác minh.')}
          </span>
        )}
      </div>
    </div>
  );
}
