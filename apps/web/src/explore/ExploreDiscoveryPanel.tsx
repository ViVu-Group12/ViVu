import { isCatalogPhoto } from './catalogPlace';
import type { CatalogPlace } from './catalogPlace';
import placeholder from './place-placeholder.svg';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useCatalogData, UUID_RE } from './useCatalogData';
import type { SelectedPlace } from '../map/goong';
import type { Kind, SearchResult } from '../../../api/src/discovery/types';
import danang from '../assets/planner/danang.png';
import halong from '../assets/planner/halong.png';
import hoian from '../assets/planner/hoian.png';
import { demoPlaces, matchDemoPlaces } from './demoPlaces';
import { useExploreSuggestions } from './useExploreSuggestions';
import { UnifiedPlaceDetail } from './UnifiedPlaceDetail';
import { useI18n } from '../i18n/useI18n';
import { DemoPlaceDetails } from './DemoPlaceDetails';
import {
  catalogParameters,
  kinds,
  allergens,
  dedupeSearchItems,
  describeActiveFilters,
  emptySharedFilters,
  hasActiveSharedFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from './sharedDiscoveryState';
import './explore-panel.css';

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

function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter((value) => value !== item) : [...items, item];
}

const emptyRecords: CatalogPlace[] = [];

type Props = {
  onExpired?: () => void;
  header: ReactNode;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onPlaces: (places: CatalogPlace[]) => void;
  onClose?: () => void;
  initialQuery?: string;
  hidden?: boolean;
  detailOnly?: boolean;
  goongPlace?: SelectedPlace | null;
  onAddPlace?: (place: { name: string; lat?: number; lng?: number }) => void;
  goongId?: string;
  center?: { lat: number; lng: number };
  onGoongPin?: (place: SelectedPlace | undefined) => void;
  searchRevision?: number;
  sharedFilters?: SharedDiscoveryFilters;
  onSharedFiltersChange?: (next: SharedDiscoveryFilters) => void;
  activeSource?: 'catalog' | 'ai';
  aiResult?: SearchResult | null;
  aiFailedMessage?: string;
  onUseArea?: (region: string) => void;
};

export function ExploreDiscoveryPanel({
  onExpired,
  header,
  selectedId,
  onSelect,
  onPlaces,
  onClose,
  initialQuery = '',
  hidden = false,
  detailOnly = false,
  goongPlace,
  goongId,
  center,
  onGoongPin,
  onAddPlace,
  sharedFilters,
  searchRevision,
  onSharedFiltersChange,
  activeSource: source = 'catalog',
  aiResult: reply = null,
  aiFailedMessage: failure = '',
  onUseArea,
}: Props) {
  const language = useI18n().language === 'vi' ? 1 : 0;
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
    !hidden && !detailOnly && structured ? '/discovery/search' : null,
    onExpired,
    structured
      ? JSON.stringify({ mode: 'manual', confirmedFilters: toNaturalFilters(filters) })
      : undefined,
  );
  const activeSource = structured ? 'ai' : source;
  const suggestions = useExploreSuggestions(
    filters,
    !hidden && !detailOnly && activeSource === 'catalog' && !goongPlace,
    center,
  );
  const external = goongPlace ?? suggestions.detail;
  const closeExternal = suggestions.close;
  useEffect(() => {
    if (selectedId) closeExternal();
  }, [selectedId, closeExternal]);
  useEffect(() => onGoongPin?.(suggestions.detail), [suggestions.detail, onGoongPin]);
  const aiResult = structured && manual.state === 'ready' ? manual.data : reply;
  const aiFailedMessage =
    structured && manual.state === 'error'
      ? tx('Search unavailable. Try again.', 'Không thể tìm kiếm. Hãy thử lại.')
      : failure;
  const [input, setInput] = useState(query);
  const [priceInput, setPriceInput] = useState(price);
  const filterKey = JSON.stringify([searchRevision, catalogParameters(filters).toString()]);
  const [pagination, setPagination] = useState({ filterKey, page: 1 });
  const page = pagination.filterKey === filterKey ? pagination.page : 1;
  const setPage = (next: number) => setPagination({ filterKey, page: next });
  useEffect(() => {
    setInput(query);
  }, [query, searchRevision]);
  useEffect(() => {
    setPriceInput(price);
  }, [price, searchRevision]);
  const updateFilters = (next: SharedDiscoveryFilters) => {
    setPage(1);
    if (onSharedFiltersChange) onSharedFiltersChange(next);
    else setLocalFilters(next);
  };
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const detailsButton = useRef<HTMLButtonElement | null>(null);
  const [regions, retryRegions] = useCatalogData<{ items: string[] }>(
    hidden || detailOnly ? null : endpoint + '/regions',
    onExpired,
  );
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  catalogParameters(filters).forEach((value, key) => params.set(key, value));
  const [results, retryResults] = useCatalogData<{ items: CatalogPlace[]; total: number }>(
    hidden || detailOnly || activeSource !== 'catalog' ? null : endpoint + '/records?' + params,
    onExpired,
  );
  const examples = useMemo(() => {
    if (activeSource !== 'catalog' || excluded.length || price || page !== 1) return [];
    return matchDemoPlaces(query).filter(
      (place) =>
        (!kind.length || kind.includes(place.kind)) && (!region || place.region === region),
    );
  }, [activeSource, excluded, kind, page, price, query, region]);
  const pageRecords = results.state === 'ready' ? results.data.items : emptyRecords;
  const records = useMemo(() => {
    const matches = suggestions.mapped;
    return page === 1
      ? [...pageRecords, ...matches.filter((p) => !pageRecords.some((row) => row.id === p.id))]
      : pageRecords.filter((row) => !matches.some((p) => p.id === row.id));
  }, [pageRecords, suggestions.mapped, page]);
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
        id: place.id,
        kind: place.kind,
        name: place.name,
        region: place.region,
        address: place.address,
        lat: place.lat,
        lng: place.lng,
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
    if (selectedId || external) detailHeading.current?.focus({ preventScroll: true });
    else if (detailsButton.current?.isConnected) detailsButton.current.focus();
  }, [selectedId, external]);

  return (
    <div hidden={hidden} className="explore-panel-wrap explore-panel-wrap--expanded">
      <section
        className="explore-panel"
        aria-label={tx('Explore filters', 'Bộ lọc khám phá')}
        lang={language ? 'vi' : 'en'}
      >
        {header}
        <div hidden={Boolean(selectedId || external)} className="explore-catalog-list-view">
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
                                  suggestions.close();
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
              {activeSource === 'catalog' && (results.state === 'ready' || records.length > 0) && (
                <>
                  {results.state === 'ready' && (
                    <p className="explore-results-meta" role="status">
                      {tx(
                        `Showing ${pageRecords.length} of ${results.data.total} places`,
                        `Hiển thị ${pageRecords.length}/${results.data.total} địa điểm`,
                      )}
                    </p>
                  )}
                  {page === 1 && suggestions.mapped.length > 0 && (
                    <p className="explore-results-meta">
                      {tx(
                        'Includes catalog matches from Goong',
                        'Bao gồm địa điểm trong danh mục khớp với Goong',
                      )}
                    </p>
                  )}
                  {page > 1 && pageRecords.length > 0 && !records.length && (
                    <p>
                      {tx(
                        'These places already appeared on the first page.',
                        'Các địa điểm này đã có ở trang đầu.',
                      )}
                    </p>
                  )}
                  {records.length === 0 && pageRecords.length === 0 && (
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
                        <img
                          className="explore-card-thumb"
                          src={place.photoUrls?.find(isCatalogPhoto) ?? placeholder}
                          onError={(event) => {
                            if (event.currentTarget.getAttribute('src') !== placeholder)
                              event.currentTarget.src = placeholder;
                          }}
                          alt=""
                          loading="lazy"
                        />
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
                                suggestions.close();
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
                  {results.state === 'ready' && results.data.total > pageSize && (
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
              {suggestions.error && (
                <div role="status">
                  {tx('Goong search unavailable.', 'Không thể tìm trên Goong.')}{' '}
                  <button type="button" className="explore-back-btn" onClick={suggestions.retry}>
                    {tx('Retry Goong', 'Thử lại Goong')}
                  </button>
                </div>
              )}
              {suggestions.items.length > 0 && (
                <section aria-label="Goong">
                  <h3>Goong</h3>
                  <p className="explore-card-warning">
                    {tx(
                      'Live map results · Not checked against filters or allergy requirements.',
                      'Kết quả bản đồ · Chưa kiểm tra theo bộ lọc hoặc yêu cầu dị ứng.',
                    )}
                  </p>
                  <ul className="explore-card-list">
                    {suggestions.items.map((item) => (
                      <li className="explore-card" key={item.id}>
                        <img className="explore-card-thumb" alt="" src={placeholder} />
                        <div className="explore-card-body">
                          <h4>{item.name}</h4>
                          <p className="explore-card-address">{item.address}</p>
                          {suggestions.failed === item.id && (
                            <p role="alert">
                              {tx(
                                'Could not load this place. Try again.',
                                'Không thể tải địa điểm. Hãy thử lại.',
                              )}
                            </p>
                          )}
                          <button
                            type="button"
                            className="explore-details-btn"
                            aria-label={tx(`Details for ${item.name}`, `Chi tiết ${item.name}`)}
                            disabled={suggestions.pending === item.id}
                            onClick={(event) => {
                              detailsButton.current = event.currentTarget;
                              void suggestions.open(item.id);
                            }}
                          >
                            {tx('Details', 'Chi tiết')}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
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
                                suggestions.close();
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
            </div>
          </div>
        </div>
        {external && (
          <UnifiedPlaceDetail
            key={external.id}
            place={external}
            language={language}
            heading={detailHeading}
            onBack={() => (goongPlace ? onClose?.() : suggestions.close())}
            onAddPlace={onAddPlace}
          />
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
            onExpired={onExpired}
            key={selectedId}
            id={selectedId}
            onAddPlace={onAddPlace}
            goongId={goongId ?? suggestions.goongId(selectedId)}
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
  onExpired,
  id,
  onAddPlace,
  goongId,
  onBack,
  language,
  heading,
}: {
  onExpired?: () => void;
  id: string;
  onAddPlace?: Props['onAddPlace'];
  goongId?: string;
  onBack: () => void;
  language: number;
  heading: React.RefObject<HTMLHeadingElement>;
}) {
  const tx = (en: string, vi: string) => (language ? vi : en);
  const [result, retry] = useCatalogData<CatalogPlace>(
    endpoint + '/' + encodeURIComponent(id),
    onExpired,
  );
  const place = result.state === 'ready' ? result.data : null;
  useEffect(() => {
    heading.current?.focus();
  }, [result.state, heading]);
  if (place)
    return (
      <UnifiedPlaceDetail
        place={place}
        language={language}
        heading={heading}
        onBack={onBack}
        onAddPlace={onAddPlace}
        onExpired={onExpired}
        goongId={goongId}
      />
    );
  return (
    <div className="explore-detail">
      <div className="explore-detail-toolbar">
        <button className="explore-back-btn" type="button" onClick={onBack}>
          {tx('Back to results', 'Quay lại kết quả')}
        </button>
      </div>
      <h2 className="explore-detail-title" tabIndex={-1} ref={heading}>
        {tx('Place details', 'Chi tiết địa điểm')}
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
    </div>
  );
}
