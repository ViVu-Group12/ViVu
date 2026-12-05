import { useState } from 'react';
import type { ReactNode } from 'react';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { formatVnd } from '../sprint3/api';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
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
}: Props) {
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
      <section className="explore-panel" aria-label="Bảng khám phá địa điểm">
        {header}

        {selectedRecord ? (
          <div className="explore-detail" aria-label={`Chi tiết ${selectedRecord.name}`}>
            <div className="explore-detail-toolbar">
              <button
                type="button"
                className="explore-back-btn"
                onClick={() => onSelectRecord(null)}
              >
                ← Quay lại
              </button>
              <span className="explore-kind-badge">{getKindLabel(selectedRecord.kind)}</span>
            </div>

            {selectedRecord.photoUrls?.[0] ? (
              <img
                className="explore-detail-photo"
                src={selectedRecord.photoUrls[0]}
                alt={selectedRecord.name}
              />
            ) : (
              <div className="explore-photo-fallback">Chưa có ảnh</div>
            )}

            <h2 className="explore-detail-title">{selectedRecord.name}</h2>
            <p className="explore-detail-meta">
              {selectedRecord.region} · {selectedRecord.address}
            </p>
            <p className="explore-detail-desc">{selectedRecord.description}</p>

            <div className="explore-detail-section">
              <h3>Thông tin cơ bản &amp; Giá tham khảo</h3>
              <dl className="explore-facts">
                <div>
                  <dt>Loại địa điểm</dt>
                  <dd>{getKindLabel(selectedRecord.kind)}</dd>
                </div>
                <div>
                  <dt>Địa chỉ</dt>
                  <dd>{selectedRecord.address}</dd>
                </div>
                <div>
                  <dt>Giá tham khảo</dt>
                  <dd>{formatRecordPrice(selectedRecord)}</dd>
                </div>
                <div>
                  <dt>Nguồn dữ liệu</dt>
                  <dd>{selectedRecord.sourceName}</dd>
                </div>
              </dl>
            </div>

            <div className="explore-detail-section explore-safety-box">
              <h3>Thành phần &amp; An toàn dị ứng</h3>
              <dl className="explore-facts">
                <div>
                  <dt>Thành phần</dt>
                  <dd>{formatIngredientSummary(selectedRecord)}</dd>
                </div>
                <div>
                  <dt>Nguy cơ tiếp xúc chéo</dt>
                  <dd>{formatCrossContactSummary(selectedRecord)}</dd>
                </div>
              </dl>
            </div>

            {selectedRecord.menuItems && selectedRecord.menuItems.length > 0 && (
              <div className="explore-detail-section">
                <h3>Thực đơn tham khảo</h3>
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
              <h3>Thông tin liên hệ</h3>
              {selectedRecord.websiteUrl || selectedRecord.phone ? (
                <div className="explore-contact-links">
                  {selectedRecord.websiteUrl && (
                    <a
                      href={selectedRecord.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="explore-link-btn"
                    >
                      Mở website ↗
                    </a>
                  )}
                  {selectedRecord.phone && (
                    <a href={`tel:${selectedRecord.phone}`} className="explore-link-btn secondary">
                      Gọi {selectedRecord.phone}
                    </a>
                  )}
                </div>
              ) : (
                <p className="explore-muted">Chưa có thông tin liên hệ trực tiếp.</p>
              )}
              <small className="explore-muted">
                Liên hệ trực tiếp với cơ sở. ViVu không thực hiện đặt chỗ hay thanh toán nội bộ.
              </small>
            </div>

            <DiscoveryReviewsSection
              key={selectedRecord.id}
              recordId={selectedRecord.id}
              recordName={selectedRecord.name}
            />
          </div>
        ) : (
          <>
            <form
              className="explore-nl-form"
              aria-label="Tìm kiếm địa điểm tự nhiên"
              onSubmit={handleInterpret}
            >
              <input
                type="search"
                aria-label="Search Vietnam places"
                placeholder="Tìm địa điểm hoặc nhập nhu cầu ăn uống (VD: Nhà hàng Đà Nẵng, dị ứng hải sản)…"
                value={nlInput}
                onChange={(event) => setNlInput(event.target.value)}
              />
              <button type="submit" className="explore-nl-submit">
                Tìm kiếm
              </button>
            </form>

            {pendingInferred && (
              <div
                className="explore-inferred-box"
                role="region"
                aria-label="Bộ lọc hệ thống suy ra"
              >
                <div className="explore-inferred-header">
                  <strong>Bộ lọc hệ thống suy ra</strong>
                  <small>Kiểm tra và chỉnh sửa trước khi áp dụng</small>
                </div>
                <div className="explore-chip-row">
                  {pendingInferred.kinds.map((code) => (
                    <button
                      key={`inf-kind-${code}`}
                      type="button"
                      className="explore-chip explore-chip--active"
                      aria-label={`Bỏ bộ lọc suy ra ${getKindLabel(code)}`}
                      onClick={() =>
                        setPendingInferred((prev) =>
                          prev
                            ? { ...prev, kinds: prev.kinds.filter((item) => item !== code) }
                            : null,
                        )
                      }
                    >
                      {getKindLabel(code)} ×
                    </button>
                  ))}
                  {pendingInferred.excludedAllergens.map((code) => (
                    <button
                      key={`inf-all-${code}`}
                      type="button"
                      className="explore-chip explore-chip--allergy-active"
                      aria-label={`Bỏ bộ lọc suy ra ${getAllergenLabel(code)}`}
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
                      {getAllergenLabel(code)} ×
                    </button>
                  ))}
                  {pendingInferred.keyword && (
                    <button
                      type="button"
                      className="explore-chip explore-chip--active"
                      aria-label={`Bỏ từ khóa suy ra ${pendingInferred.keyword}`}
                      onClick={() =>
                        setPendingInferred((prev) => (prev ? { ...prev, keyword: '' } : null))
                      }
                    >
                      Khu vực: {pendingInferred.keyword} ×
                    </button>
                  )}
                </div>
                <div className="explore-inferred-actions">
                  <button type="button" className="explore-apply-btn" onClick={applyInferred}>
                    Áp dụng bộ lọc
                  </button>
                  <button
                    type="button"
                    className="explore-clear-btn"
                    onClick={() => setPendingInferred(null)}
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}

            {hasActiveFilters(filters) && (
              <div className="explore-active-bar" aria-label="Bộ lọc đang chọn">
                <div className="explore-chip-row">
                  {filters.kinds.map((code) => (
                    <button
                      key={`act-kind-${code}`}
                      type="button"
                      className="explore-chip explore-chip--active"
                      onClick={() => toggleKind(code)}
                    >
                      {getKindLabel(code)} ×
                    </button>
                  ))}
                  {filters.excludedAllergens.map((code) => (
                    <button
                      key={`act-all-${code}`}
                      type="button"
                      className="explore-chip explore-chip--allergy-active"
                      onClick={() => toggleAllergen(code)}
                    >
                      {getAllergenLabel(code)} ×
                    </button>
                  ))}
                  {filters.keyword.trim() && (
                    <button
                      type="button"
                      className="explore-chip explore-chip--active"
                      onClick={() => onFiltersChange({ ...filters, keyword: '' })}
                    >
                      Từ khóa: {filters.keyword} ×
                    </button>
                  )}
                </div>
                <button type="button" className="explore-clear-btn" onClick={clearAllFilters}>
                  Xóa bộ lọc
                </button>
              </div>
            )}

            <div className={`explore-body ${expanded ? 'explore-body--split' : ''}`}>
              {expanded && (
                <aside className="explore-filter-column" aria-label="Bộ lọc khám phá">
                  <div className="explore-filter-group">
                    <h3>Loại địa điểm</h3>
                    <div className="explore-chip-row" role="group" aria-label="Loại địa điểm">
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
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="explore-filter-group">
                    <h3>Ăn uống &amp; Dị ứng</h3>
                    <div className="explore-chip-row" role="group" aria-label="Ăn uống và dị ứng">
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
                            {option.label}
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
                    Hiển thị <strong>{filtered.length}</strong> địa điểm
                    {!expanded && activeCount > 0 ? ` · ${activeCount} bộ lọc đang áp dụng` : ''}
                  </span>
                </div>

                {loadStatus === 'loading' && (
                  <div className="explore-state-box" role="status">
                    <strong>Đang tải danh sách địa điểm…</strong>
                    <p>Vui lòng chờ trong giây lát.</p>
                  </div>
                )}

                {loadStatus === 'error' && (
                  <div className="explore-state-box explore-state-box--error" role="alert">
                    <strong>Không thể tải dữ liệu khám phá</strong>
                    <p>{errorMessage || 'Đã xảy ra lỗi kết nối. Bạn có thể thử tải lại.'}</p>
                    {onRetry && (
                      <button type="button" className="explore-apply-btn" onClick={onRetry}>
                        Thử lại
                      </button>
                    )}
                  </div>
                )}

                {loadStatus === 'ready' && filtered.length === 0 && (
                  <div className="explore-state-box" role="status">
                    <strong>Không có địa điểm phù hợp</strong>
                    <p>Hãy bỏ bớt bộ lọc hoặc đổi từ khóa để xem thêm kết quả.</p>
                    {hasActiveFilters(filters) && (
                      <button type="button" className="explore-apply-btn" onClick={clearAllFilters}>
                        Xóa bộ lọc
                      </button>
                    )}
                  </div>
                )}

                {loadStatus === 'ready' && filtered.length > 0 && (
                  <ul className="explore-card-list" aria-label="Danh sách địa điểm">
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
                              Chưa có ảnh
                            </div>
                          )}
                          <div className="explore-card-body">
                            <div className="explore-card-top">
                              <span className="explore-kind-badge">
                                {getKindLabel(record.kind)}
                              </span>
                              <small>{record.region}</small>
                            </div>
                            <h4>{record.name}</h4>
                            <p className="explore-card-address">{record.address}</p>
                            {hasUnknownSafety && (
                              <p className="explore-card-warning">
                                Thành phần / tiếp xúc chéo: Chưa có thông tin
                              </p>
                            )}
                            <div className="explore-card-footer">
                              <span className="explore-card-price">
                                {formatRecordPrice(record)}
                              </span>
                              <button
                                type="button"
                                className="explore-details-btn"
                                onClick={() => onSelectRecord(record.id)}
                              >
                                Details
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
        aria-label={expanded ? 'Thu gọn panel Explore' : 'Mở rộng panel Explore'}
        aria-expanded={expanded}
        title={expanded ? 'Thu gọn panel' : 'Mở rộng panel bộ lọc'}
        onClick={() => onExpandedChange(!expanded)}
      >
        <img src={collapseArrow} alt="" />
      </button>
    </div>
  );
}
