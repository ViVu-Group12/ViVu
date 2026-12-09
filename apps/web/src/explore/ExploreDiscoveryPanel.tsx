import { useState } from 'react';
import type { ReactNode } from 'react';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { formatVnd } from '../sprint3/api';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
import { useI18n } from '../i18n/useI18n';
import { exploreTranslations, t, tx } from '../i18n/sprint3Translations';
import {
  ALLERGEN_OPTIONS,
  EMPTY_EXPLORE_FILTERS,
  PLACE_KIND_OPTIONS,
  filterDiscoveryRecords,
  formatCrossContactSummary,
  formatIngredientSummary,
  formatRecordPrice,
  getAllergenLabel,
  getKindLabel,
  hasActiveFilters,
  interpretDiscoveryQuery,
} from './discoveryData';
import type {
  AllergenCode,
  DiscoveryKindCode,
  DiscoveryRecordItem,
  ExploreFilterState,
  InferredQueryFilters,
} from './discoveryData';
import './explore-panel.css';

export type ExploreLoadStatus = 'ready' | 'loading' | 'error';

type Props = {
  header?: ReactNode;
  records: DiscoveryRecordItem[];
  filters: ExploreFilterState;
  onFiltersChange: (next: ExploreFilterState) => void;
  expanded: boolean;
  onExpandedChange: (next: boolean) => void;
  selectedRecordId: string | null;
  onSelectRecord: (id: string | null) => void;
  loadStatus?: ExploreLoadStatus;
  errorMessage?: string;
  onRetry?: () => void;
  useLiveApi?: boolean;
};

export function ExploreDiscoveryPanel({
  header,
  records,
  filters,
  onFiltersChange,
  expanded,
  onExpandedChange,
  selectedRecordId,
  onSelectRecord,
  loadStatus = 'ready',
  errorMessage,
  onRetry,
  useLiveApi = false,
}: Props) {
  const { language } = useI18n();
  const [nlInput, setNlInput] = useState(filters.keyword);
  const [pendingInferred, setPendingInferred] = useState<InferredQueryFilters | null>(null);

  const filtered = filterDiscoveryRecords(records, filters);
  const selectedRecord = selectedRecordId
    ? (records.find((item) => item.id === selectedRecordId) ?? null)
    : null;
  const activeCount =
    filters.kinds.length + filters.excludedAllergens.length + (filters.keyword.trim() ? 1 : 0);

  function toggleKind(code: DiscoveryKindCode) {
    const next = filters.kinds.includes(code)
      ? filters.kinds.filter((item) => item !== code)
      : [...filters.kinds, code];
    onFiltersChange({ ...filters, kinds: next });
  }

  function toggleAllergen(code: AllergenCode) {
    const next = filters.excludedAllergens.includes(code)
      ? filters.excludedAllergens.filter((item) => item !== code)
      : [...filters.excludedAllergens, code];
    onFiltersChange({ ...filters, excludedAllergens: next });
  }

  function clearAllFilters() {
    setNlInput('');
    setPendingInferred(null);
    onFiltersChange(EMPTY_EXPLORE_FILTERS);
  }

  function handleInterpret(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = nlInput.trim();
    if (!trimmed) {
      setPendingInferred(null);
      onFiltersChange({ ...filters, keyword: '' });
      return;
    }
    const inferred = interpretDiscoveryQuery(trimmed);
    if (inferred.kinds.length || inferred.excludedAllergens.length) {
      setPendingInferred(inferred);
      if (!expanded) onExpandedChange(true);
    } else {
      setPendingInferred(null);
      onFiltersChange({ ...filters, keyword: trimmed });
    }
  }

  function applyInferred() {
    if (!pendingInferred) return;
    onFiltersChange({
      kinds: Array.from(new Set([...filters.kinds, ...pendingInferred.kinds])),
      excludedAllergens: Array.from(
        new Set([...filters.excludedAllergens, ...pendingInferred.excludedAllergens]),
      ),
      keyword: pendingInferred.keyword,
    });
    setPendingInferred(null);
  }

  return (
    <div
      className={`explore-panel-wrap ${expanded ? 'explore-panel-wrap--expanded' : ''}`}
      data-expanded={expanded ? 'true' : 'false'}
    >
      <section className="explore-panel" aria-label={t(language, exploreTranslations.panelAria)}>
        {header}

        {selectedRecord ? (
          <div
            className="explore-detail"
            aria-label={tx(
              language,
              `Details for ${selectedRecord.name}`,
              `Chi tiết ${selectedRecord.name}`,
            )}
          >
            <div className="explore-detail-toolbar">
              <button
                type="button"
                className="explore-back-btn"
                onClick={() => onSelectRecord(null)}
              >
                {t(language, exploreTranslations.back)}
              </button>
              <span className="explore-kind-badge">
                {getKindLabel(selectedRecord.kind, language)}
              </span>
            </div>

            {selectedRecord.photoUrls?.[0] ? (
              <img
                className="explore-detail-photo"
                src={selectedRecord.photoUrls[0]}
                alt={selectedRecord.name}
              />
            ) : (
              <div className="explore-photo-fallback">
                {t(language, exploreTranslations.noPhoto)}
              </div>
            )}

            <h2 className="explore-detail-title">{selectedRecord.name}</h2>
            <p className="explore-detail-meta">
              {selectedRecord.region} · {selectedRecord.address}
            </p>
            <p className="explore-detail-desc">{selectedRecord.description}</p>

            <div className="explore-detail-section">
              <h3>{t(language, exploreTranslations.basicInfoHeading)}</h3>
              <dl className="explore-facts">
                <div>
                  <dt>{t(language, exploreTranslations.placeType)}</dt>
                  <dd>{getKindLabel(selectedRecord.kind, language)}</dd>
                </div>
                <div>
                  <dt>{t(language, exploreTranslations.address)}</dt>
                  <dd>{selectedRecord.address}</dd>
                </div>
                <div>
                  <dt>{t(language, exploreTranslations.indicativePrice)}</dt>
                  <dd>{formatRecordPrice(selectedRecord, language)}</dd>
                </div>
                <div>
                  <dt>{t(language, exploreTranslations.dataSource)}</dt>
                  <dd>{selectedRecord.sourceName}</dd>
                </div>
              </dl>
            </div>

            <div className="explore-detail-section explore-safety-box">
              <h3>{t(language, exploreTranslations.safetyHeading)}</h3>
              <dl className="explore-facts">
                <div>
                  <dt>{t(language, exploreTranslations.ingredients)}</dt>
                  <dd>{formatIngredientSummary(selectedRecord, language)}</dd>
                </div>
                <div>
                  <dt>{t(language, exploreTranslations.crossContact)}</dt>
                  <dd>{formatCrossContactSummary(selectedRecord, language)}</dd>
                </div>
              </dl>
            </div>

            {selectedRecord.menuItems && selectedRecord.menuItems.length > 0 && (
              <div className="explore-detail-section">
                <h3>{t(language, exploreTranslations.menuHeading)}</h3>
                <ul className="explore-menu-list">
                  {selectedRecord.menuItems.map((item) => (
                    <li key={item.name}>
                      <span>{item.name}</span>
                      <strong>{formatVnd(item.priceVnd)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="explore-detail-section">
              <h3>{t(language, exploreTranslations.contactHeading)}</h3>
              {selectedRecord.websiteUrl || selectedRecord.phone ? (
                <div className="explore-contact-links">
                  {selectedRecord.websiteUrl && (
                    <a
                      href={selectedRecord.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="explore-link-btn"
                    >
                      {t(language, exploreTranslations.openWebsite)}
                    </a>
                  )}
                  {selectedRecord.phone && (
                    <a href={`tel:${selectedRecord.phone}`} className="explore-link-btn secondary">
                      {t(language, exploreTranslations.callPrefix)} {selectedRecord.phone}
                    </a>
                  )}
                </div>
              ) : (
                <p className="explore-muted">{t(language, exploreTranslations.noDirectContact)}</p>
              )}
              <small className="explore-muted">
                {t(language, exploreTranslations.directContactDisclaimer)}
              </small>
            </div>

            <DiscoveryReviewsSection
              key={selectedRecord.id}
              recordId={selectedRecord.id}
              recordName={selectedRecord.name}
              useLiveApi={useLiveApi}
            />
          </div>
        ) : (
          <>
            <form
              className="explore-nl-form"
              aria-label={t(language, exploreTranslations.nlSearchFormAria)}
              onSubmit={handleInterpret}
            >
              <input
                type="search"
                aria-label={t(language, exploreTranslations.searchInputAria)}
                placeholder={t(language, exploreTranslations.searchPlaceholder)}
                value={nlInput}
                onChange={(event) => setNlInput(event.target.value)}
              />
              <button type="submit" className="explore-nl-submit">
                {t(language, exploreTranslations.searchButton)}
              </button>
            </form>

            {pendingInferred && (
              <div
                className="explore-inferred-box"
                role="region"
                aria-label={t(language, exploreTranslations.inferredRegionAria)}
              >
                <div className="explore-inferred-header">
                  <strong>{t(language, exploreTranslations.inferredRegionAria)}</strong>
                  <small>{t(language, exploreTranslations.inferredHint)}</small>
                </div>
                <div className="explore-chip-row">
                  {pendingInferred.kinds.map((code) => (
                    <button
                      key={`inf-kind-${code}`}
                      type="button"
                      className="explore-chip explore-chip--active"
                      aria-label={`${t(language, exploreTranslations.removeInferredPrefix)} ${getKindLabel(code, language)}`}
                      onClick={() =>
                        setPendingInferred((prev) =>
                          prev
                            ? { ...prev, kinds: prev.kinds.filter((item) => item !== code) }
                            : null,
                        )
                      }
                    >
                      {getKindLabel(code, language)} ×
                    </button>
                  ))}
                  {pendingInferred.excludedAllergens.map((code) => (
                    <button
                      key={`inf-all-${code}`}
                      type="button"
                      className="explore-chip explore-chip--allergy-active"
                      aria-label={`${t(language, exploreTranslations.removeInferredPrefix)} ${getAllergenLabel(code, language)}`}
                      onClick={() =>
                        setPendingInferred((prev) =>
                          prev
                            ? {
                                ...prev,
                                excludedAllergens: prev.excludedAllergens.filter(
                                  (item) => item !== code,
                                ),
                              }
                            : null,
                        )
                      }
                    >
                      {getAllergenLabel(code, language)} ×
                    </button>
                  ))}
                  {pendingInferred.keyword && (
                    <button
                      type="button"
                      className="explore-chip explore-chip--active"
                      aria-label={`${t(language, exploreTranslations.removeInferredKeywordPrefix)} ${pendingInferred.keyword}`}
                      onClick={() =>
                        setPendingInferred((prev) => (prev ? { ...prev, keyword: '' } : null))
                      }
                    >
                      {t(language, exploreTranslations.regionPrefix)} {pendingInferred.keyword} ×
                    </button>
                  )}
                </div>
                <div className="explore-inferred-actions">
                  <button type="button" className="explore-apply-btn" onClick={applyInferred}>
                    {t(language, exploreTranslations.applyFilters)}
                  </button>
                  <button
                    type="button"
                    className="explore-clear-btn"
                    onClick={() => setPendingInferred(null)}
                  >
                    {t(language, exploreTranslations.cancel)}
                  </button>
                </div>
              </div>
            )}

            {hasActiveFilters(filters) && (
              <div
                className="explore-active-bar"
                aria-label={t(language, exploreTranslations.activeFiltersAria)}
              >
                <div className="explore-chip-row">
                  {filters.kinds.map((code) => (
                    <button
                      key={`act-kind-${code}`}
                      type="button"
                      className="explore-chip explore-chip--active"
                      onClick={() => toggleKind(code)}
                    >
                      {getKindLabel(code, language)} ×
                    </button>
                  ))}
                  {filters.excludedAllergens.map((code) => (
                    <button
                      key={`act-all-${code}`}
                      type="button"
                      className="explore-chip explore-chip--allergy-active"
                      onClick={() => toggleAllergen(code)}
                    >
                      {getAllergenLabel(code, language)} ×
                    </button>
                  ))}
                  {filters.keyword.trim() && (
                    <button
                      type="button"
                      className="explore-chip explore-chip--active"
                      onClick={() => onFiltersChange({ ...filters, keyword: '' })}
                    >
                      {t(language, exploreTranslations.keywordPrefix)} {filters.keyword} ×
                    </button>
                  )}
                </div>
                <button type="button" className="explore-clear-btn" onClick={clearAllFilters}>
                  {t(language, exploreTranslations.clearFilters)}
                </button>
              </div>
            )}

            <div className={`explore-body ${expanded ? 'explore-body--split' : ''}`}>
              {expanded && (
                <aside
                  className="explore-filter-column"
                  aria-label={t(language, exploreTranslations.filtersAsideAria)}
                >
                  <div className="explore-filter-group">
                    <h3>{t(language, exploreTranslations.placeType)}</h3>
                    <div
                      className="explore-chip-row"
                      role="group"
                      aria-label={t(language, exploreTranslations.placeType)}
                    >
                      {PLACE_KIND_OPTIONS.map((option) => {
                        const pressed = filters.kinds.includes(option.code);
                        return (
                          <button
                            key={option.code}
                            type="button"
                            className={`explore-chip ${pressed ? 'explore-chip--active' : ''}`}
                            aria-pressed={pressed}
                            data-filter-code={option.code}
                            onClick={() => toggleKind(option.code)}
                          >
                            {getKindLabel(option.code, language)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="explore-filter-group">
                    <h3>{t(language, exploreTranslations.dietaryHeading)}</h3>
                    <div
                      className="explore-chip-row"
                      role="group"
                      aria-label={t(language, exploreTranslations.dietaryGroupAria)}
                    >
                      {ALLERGEN_OPTIONS.map((option) => {
                        const pressed = filters.excludedAllergens.includes(option.code);
                        return (
                          <button
                            key={option.code}
                            type="button"
                            className={`explore-chip ${pressed ? 'explore-chip--allergy-active' : ''}`}
                            aria-pressed={pressed}
                            data-filter-code={option.code}
                            onClick={() => toggleAllergen(option.code)}
                          >
                            {getAllergenLabel(option.code, language)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </aside>
              )}

              <div className="explore-results-column">
                <div className="explore-results-meta">
                  <span>
                    {language === 'vi' ? (
                      <>
                        Hiển thị <strong>{filtered.length}</strong> địa điểm
                        {!expanded && activeCount > 0
                          ? ` · ${activeCount} bộ lọc đang áp dụng`
                          : ''}
                      </>
                    ) : (
                      <>
                        Showing <strong>{filtered.length}</strong>{' '}
                        {filtered.length === 1 ? 'place' : 'places'}
                        {!expanded && activeCount > 0
                          ? ` · ${activeCount} active ${activeCount === 1 ? 'filter' : 'filters'}`
                          : ''}
                      </>
                    )}
                  </span>
                </div>

                {loadStatus === 'loading' && (
                  <div className="explore-state-box" role="status">
                    <strong>{t(language, exploreTranslations.loadingTitle)}</strong>
                    <p>{t(language, exploreTranslations.loadingBody)}</p>
                  </div>
                )}

                {loadStatus === 'error' && (
                  <div className="explore-state-box explore-state-box--error" role="alert">
                    <strong>{t(language, exploreTranslations.errorTitle)}</strong>
                    <p>{errorMessage || t(language, exploreTranslations.errorFallback)}</p>
                    {onRetry && (
                      <button type="button" className="explore-apply-btn" onClick={onRetry}>
                        {t(language, exploreTranslations.retry)}
                      </button>
                    )}
                  </div>
                )}

                {loadStatus === 'ready' && filtered.length === 0 && (
                  <div className="explore-state-box" role="status">
                    <strong>{t(language, exploreTranslations.emptyTitle)}</strong>
                    <p>{t(language, exploreTranslations.emptyBody)}</p>
                    {hasActiveFilters(filters) && (
                      <button type="button" className="explore-apply-btn" onClick={clearAllFilters}>
                        {t(language, exploreTranslations.clearFilters)}
                      </button>
                    )}
                  </div>
                )}

                {loadStatus === 'ready' && filtered.length > 0 && (
                  <ul
                    className="explore-card-list"
                    aria-label={t(language, exploreTranslations.placeListAria)}
                  >
                    {filtered.map((record) => {
                      const hasUnknownSafety =
                        record.ingredientKnowledge === 'UNKNOWN' ||
                        record.crossContactKnowledge === 'UNKNOWN';
                      return (
                        <li key={record.id} className="explore-card">
                          {record.photoUrls?.[0] ? (
                            <img
                              className="explore-card-thumb"
                              src={record.photoUrls[0]}
                              alt={record.name}
                            />
                          ) : (
                            <div className="explore-card-thumb explore-card-thumb--empty">
                              {t(language, exploreTranslations.noPhoto)}
                            </div>
                          )}
                          <div className="explore-card-body">
                            <div className="explore-card-top">
                              <span className="explore-kind-badge">
                                {getKindLabel(record.kind, language)}
                              </span>
                              <small>{record.region}</small>
                            </div>
                            <h4>{record.name}</h4>
                            <p className="explore-card-address">{record.address}</p>
                            {hasUnknownSafety && (
                              <p className="explore-card-warning">
                                {t(language, exploreTranslations.unknownSafetyWarning)}
                              </p>
                            )}
                            <div className="explore-card-footer">
                              <span className="explore-card-price">
                                {formatRecordPrice(record, language)}
                              </span>
                              <button
                                type="button"
                                className="explore-details-btn"
                                onClick={() => onSelectRecord(record.id)}
                              >
                                {t(language, exploreTranslations.detailsButton)}
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      <button
        type="button"
        className={`explore-edge-toggle ${expanded ? 'is-expanded' : ''}`}
        aria-label={
          expanded
            ? t(language, exploreTranslations.collapsePanelAria)
            : t(language, exploreTranslations.expandPanelAria)
        }
        aria-expanded={expanded}
        title={
          expanded
            ? t(language, exploreTranslations.collapsePanelTitle)
            : t(language, exploreTranslations.expandPanelTitle)
        }
        onClick={() => onExpandedChange(!expanded)}
      >
        <img src={collapseArrow} alt="" />
      </button>
    </div>
  );
}
