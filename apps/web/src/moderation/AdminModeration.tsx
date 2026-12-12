import { useCallback, useEffect, useState } from 'react';
import { ApiFailure } from '../api';
import { formatVnd, moderationApi } from './api';
import type {
  ListingQueueFilterStatus,
  ModerationAction,
  ModerationDecisionAudit,
  ModerationListing,
  ModerationReview,
  ModerationVisibility,
} from './api';
import './moderation.css';

type QueueTab = 'services' | 'reviews' | 'history';
type Locale = 'en' | 'vi';

const PAGE_SIZE = 20;

const copy = {
  en: {
    title: 'Admin Content Moderation',
    subtitle:
      'Hide or restore eligible service listings and public reviews with mandatory reasons, version checks, and full audit history.',
    refresh: 'Refresh queues',
    refreshing: 'Refreshing…',
    langSwitch: 'Tiếng Việt',
    deniedTitle: 'Administrator access required',
    deniedBody:
      'Only administrators can view moderation queues or hide and restore listings and reviews. Non-admin API requests are also rejected by the server (403).',
    kpiListings: 'Listings in queue',
    kpiReviews: 'Reviews in queue',
    kpiHiddenListings: 'Hidden listings (page)',
    kpiHiddenReviews: 'Hidden reviews (page)',
    tabServices: 'Service listings',
    tabReviews: 'Public reviews',
    tabHistory: 'Decision history',
    filterStatus: 'Filter status',
    allStatuses: 'All',
    loadingListings: 'Loading service listings…',
    loadingReviews: 'Loading public reviews…',
    emptyListings: 'No service listings match the current filter.',
    emptyReviews: 'No reviews match the current filter.',
    retry: 'Try again',
    details: 'Details',
    hideDetails: 'Hide details',
    reasonLabel: 'Moderation reason (required)',
    reasonPlaceholder: 'Enter a clear reason for hiding or restoring…',
    reasonRequired: 'A non-blank moderation reason is required for Hide and Restore actions.',
    hideListing: 'Hide listing',
    restoreListing: 'Restore listing',
    hideReview: 'Hide review',
    restoreReview: 'Restore review',
    saving: 'Submitting…',
    archivedNote: 'Archived listings cannot be hidden or restored.',
    ineligibleListingNote:
      'Only approved, non-archived listings are eligible for moderation hide/restore.',
    reviewPrivacyNote:
      'Public review content only. Private supporting evidence is excluded from Admin moderation. Hiding or restoring advances the review-set version so public ratings and summaries stay consistent.',
    listingHiddenSuccess: (name: string) => `Hidden listing "${name}" from public discovery.`,
    listingRestoredSuccess: (name: string) => `Restored listing "${name}" to public discovery.`,
    reviewHiddenSuccess: (id: string) =>
      `Hidden review #${id}. Public ratings and review summaries will reflect the updated eligibility.`,
    reviewRestoredSuccess: (id: string) =>
      `Restored review #${id}. Public ratings and review summaries will reflect the updated eligibility.`,
    staleConflict:
      'This item changed on the server (409 conflict). The latest queue version has been loaded and your entered reason was kept so you can review and retry.',
    forbiddenError: 'Administrator permission required (403 Forbidden).',
    notFoundError: 'The content was not found (404). The queue has been refreshed.',
    loadListingsError: 'Could not load service listings. Please try again.',
    loadReviewsError: 'Could not load public reviews. Please try again.',
    submitError: 'Could not apply moderation decision. Your entered reason was preserved.',
    prev: 'Previous',
    next: 'Next',
    pageSummary: (page: number, totalPages: number, total: number) =>
      `Page ${page} of ${totalPages} · ${total} total`,
    emptyHistory: 'No moderation decisions have been recorded in this session yet.',
    restaurant: 'Restaurant',
    hotel: 'Hotel',
    menuLabel: 'Menu',
    nightlyRateLabel: 'Indicative nightly rate',
    addressLabel: 'Address',
    websiteLabel: 'Website',
    phoneLabel: 'Phone',
    lastDecisionLabel: 'Last decision reason',
    reviewTargetLabel: 'Discovery record',
    reasonPrefix: 'Reason',
    transitionPrefix: 'Transition',
  },
  vi: {
    title: 'Quản trị kiểm duyệt nội dung',
    subtitle:
      'Ẩn hoặc khôi phục dịch vụ và đánh giá công khai đủ điều kiện kèm lý do bắt buộc, kiểm tra phiên bản và nhật ký kiểm toán.',
    refresh: 'Làm mới hàng đợi',
    refreshing: 'Đang tải…',
    langSwitch: 'English',
    deniedTitle: 'Yêu cầu quyền Quản trị viên',
    deniedBody:
      'Chỉ quản trị viên (Admin) mới được xem hàng đợi kiểm duyệt hoặc ẩn/khôi phục dịch vụ và đánh giá. Máy chủ cũng từ chối mọi yêu cầu không phải Admin (403).',
    kpiListings: 'Dịch vụ trong hàng đợi',
    kpiReviews: 'Đánh giá trong hàng đợi',
    kpiHiddenListings: 'Dịch vụ đang ẩn (trang này)',
    kpiHiddenReviews: 'Đánh giá đang ẩn (trang này)',
    tabServices: 'Dịch vụ',
    tabReviews: 'Đánh giá công khai',
    tabHistory: 'Lịch sử quyết định',
    filterStatus: 'Lọc trạng thái',
    allStatuses: 'Tất cả',
    loadingListings: 'Đang tải danh sách dịch vụ…',
    loadingReviews: 'Đang tải danh sách đánh giá…',
    emptyListings: 'Không có dịch vụ nào khớp bộ lọc hiện tại.',
    emptyReviews: 'Không có đánh giá nào khớp bộ lọc hiện tại.',
    retry: 'Thử lại',
    details: 'Chi tiết',
    hideDetails: 'Ẩn chi tiết',
    reasonLabel: 'Lý do kiểm duyệt (bắt buộc)',
    reasonPlaceholder: 'Nhập lý do cụ thể khi ẩn hoặc khôi phục…',
    reasonRequired: 'Bắt buộc nhập lý do (không được để trống) khi Ẩn hoặc Khôi phục.',
    hideListing: 'Ẩn dịch vụ',
    restoreListing: 'Khôi phục dịch vụ',
    hideReview: 'Ẩn đánh giá',
    restoreReview: 'Khôi phục đánh giá',
    saving: 'Đang xử lý…',
    archivedNote: 'Dịch vụ đã lưu trữ (ARCHIVED) không thể ẩn hoặc khôi phục.',
    ineligibleListingNote:
      'Chỉ dịch vụ đã duyệt (APPROVED) và chưa lưu trữ mới có thể ẩn/khôi phục.',
    reviewPrivacyNote:
      'Chỉ hiển thị nội dung đánh giá công khai — không cấp quyền xem tệp minh chứng riêng tư. Ẩn hoặc khôi phục sẽ cập nhật phiên bản tập đánh giá để điểm số và tóm tắt luôn đồng bộ.',
    listingHiddenSuccess: (name: string) => `Đã ẩn dịch vụ "${name}" khỏi danh mục công khai.`,
    listingRestoredSuccess: (name: string) =>
      `Đã khôi phục hiển thị dịch vụ "${name}" trên danh mục công khai.`,
    reviewHiddenSuccess: (id: string) =>
      `Đã ẩn đánh giá #${id}. Điểm trung bình công khai và bản tóm tắt liên quan sẽ tự cập nhật.`,
    reviewRestoredSuccess: (id: string) =>
      `Đã khôi phục đánh giá #${id}. Điểm trung bình công khai và bản tóm tắt liên quan sẽ tự cập nhật.`,
    staleConflict:
      'Nội dung đã thay đổi trên máy chủ (xung đột 409). Đã tải lại phiên bản mới nhất và giữ nguyên lý do bạn nhập để kiểm tra rồi thử lại.',
    forbiddenError: 'Chỉ tài khoản quản trị viên mới có quyền thực hiện (403 Forbidden).',
    notFoundError: 'Không tìm thấy nội dung cần kiểm duyệt (404). Đã tải lại hàng đợi.',
    loadListingsError: 'Không thể tải hàng đợi dịch vụ. Vui lòng thử lại.',
    loadReviewsError: 'Không thể tải hàng đợi đánh giá. Vui lòng thử lại.',
    submitError: 'Không thể lưu quyết định kiểm duyệt. Lý do bạn nhập vẫn được giữ lại.',
    prev: 'Trang trước',
    next: 'Trang sau',
    pageSummary: (page: number, totalPages: number, total: number) =>
      `Trang ${page} / ${totalPages} · Tổng ${total} mục`,
    emptyHistory: 'Chưa có quyết định kiểm duyệt nào trong phiên này.',
    restaurant: 'Nhà hàng',
    hotel: 'Khách sạn',
    menuLabel: 'Thực đơn',
    nightlyRateLabel: 'Giá phòng tham khảo/đêm',
    addressLabel: 'Địa chỉ',
    websiteLabel: 'Website',
    phoneLabel: 'Điện thoại',
    lastDecisionLabel: 'Lý do quyết định gần nhất',
    reviewTargetLabel: 'Mã địa điểm',
    reasonPrefix: 'Lý do',
    transitionPrefix: 'Chuyển trạng thái',
  },
} as const;

type Props = {
  isAdmin: boolean;
  onExpired?: () => void;
};

export function AdminModeration({ isAdmin, onExpired }: Props) {
  const [locale, setLocale] = useState<Locale>('en');
  const t = copy[locale];

  const [tab, setTab] = useState<QueueTab>('services');

  // Services queue state
  const [servicePage, setServicePage] = useState(1);
  const [serviceStatus, setServiceStatus] = useState<ListingQueueFilterStatus | ''>('');
  const [services, setServices] = useState<ModerationListing[]>([]);
  const [servicesTotal, setServicesTotal] = useState(0);
  const [loadingServices, setLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');
  const [expandedServiceIds, setExpandedServiceIds] = useState<Record<string, boolean>>({});

  // Reviews queue state
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewStatus, setReviewStatus] = useState<ModerationVisibility | ''>('');
  const [reviews, setReviews] = useState<ModerationReview[]>([]);
  const [reviewsTotal, setReviewsTotal] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewsError, setReviewsError] = useState('');

  // Shared moderation state
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [conflictBanner, setConflictBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [audits, setAudits] = useState<ModerationDecisionAudit[]>([]);

  const loadServices = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingServices(true);
    setServicesError('');
    try {
      const response = await moderationApi.listServices({
        page: servicePage,
        pageSize: PAGE_SIZE,
        status: serviceStatus || undefined,
      });
      setServices(response.items);
      setServicesTotal(response.total);
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setServicesError(copy[locale].forbiddenError);
        return;
      }
      setServicesError(error instanceof Error ? error.message : copy[locale].loadListingsError);
    } finally {
      setLoadingServices(false);
    }
  }, [isAdmin, servicePage, serviceStatus, locale, onExpired]);

  const loadReviews = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingReviews(true);
    setReviewsError('');
    try {
      const response = await moderationApi.listReviews({
        page: reviewPage,
        pageSize: PAGE_SIZE,
        status: reviewStatus || undefined,
      });
      setReviews(response.items);
      setReviewsTotal(response.total);
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setReviewsError(copy[locale].forbiddenError);
        return;
      }
      setReviewsError(error instanceof Error ? error.message : copy[locale].loadReviewsError);
    } finally {
      setLoadingReviews(false);
    }
  }, [isAdmin, reviewPage, reviewStatus, locale, onExpired]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  if (!isAdmin) {
    return (
      <main className="planner-page mod-page" aria-label={t.deniedTitle}>
        <section className="mod-card">
          <h1>{t.deniedTitle}</h1>
          <p className="mod-error" role="alert">
            {t.deniedBody}
          </p>
        </section>
      </main>
    );
  }

  async function submitServiceModeration(listing: ModerationListing, action: ModerationAction) {
    if (busyId) return;
    setStatusBanner('');
    setConflictBanner('');
    setErrorBanner('');

    const trimmedReason = (reasons[listing.id] ?? '').trim();
    if (!trimmedReason) {
      setErrorBanner(t.reasonRequired);
      return;
    }

    setBusyId(listing.id);
    try {
      const result = await moderationApi.moderateService(listing.id, {
        expectedVersion: listing.version,
        action,
        reason: trimmedReason,
      });
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [listing.id]: '' }));
      setStatusBanner(
        action === 'HIDE'
          ? t.listingHiddenSuccess(listing.name)
          : t.listingRestoredSuccess(listing.name),
      );
      await loadServices();
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setErrorBanner(error.message || t.forbiddenError);
        return;
      }
      if (error instanceof ApiFailure && error.status === 404) {
        setErrorBanner(error.message || t.notFoundError);
        await loadServices();
        return;
      }
      if (error instanceof ApiFailure && error.status === 409) {
        await loadServices();
        setConflictBanner(error.message ? `${error.message} ${t.staleConflict}` : t.staleConflict);
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : t.submitError);
    } finally {
      setBusyId(null);
    }
  }

  async function submitReviewModeration(review: ModerationReview, action: ModerationAction) {
    if (busyId) return;
    setStatusBanner('');
    setConflictBanner('');
    setErrorBanner('');

    const trimmedReason = (reasons[review.id] ?? '').trim();
    if (!trimmedReason) {
      setErrorBanner(t.reasonRequired);
      return;
    }

    setBusyId(review.id);
    try {
      const result = await moderationApi.moderateReview(review.id, {
        expectedVersion: review.version,
        action,
        reason: trimmedReason,
      });
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [review.id]: '' }));
      setStatusBanner(
        action === 'HIDE' ? t.reviewHiddenSuccess(review.id) : t.reviewRestoredSuccess(review.id),
      );
      await loadReviews();
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setErrorBanner(error.message || t.forbiddenError);
        return;
      }
      if (error instanceof ApiFailure && error.status === 404) {
        setErrorBanner(error.message || t.notFoundError);
        await loadReviews();
        return;
      }
      if (error instanceof ApiFailure && error.status === 409) {
        await loadReviews();
        setConflictBanner(error.message ? `${error.message} ${t.staleConflict}` : t.staleConflict);
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : t.submitError);
    } finally {
      setBusyId(null);
    }
  }

  const hiddenServicesCount = services.filter((item) => item.visibility === 'HIDDEN').length;
  const hiddenReviewsCount = reviews.filter((item) => item.visibility === 'HIDDEN').length;
  const serviceTotalPages = Math.max(1, Math.ceil(servicesTotal / PAGE_SIZE));
  const reviewTotalPages = Math.max(1, Math.ceil(reviewsTotal / PAGE_SIZE));

  return (
    <main className="planner-page mod-page" aria-label={t.title}>
      <div className="mod-header">
        <div>
          <h1>{t.title}</h1>
          <p className="mod-subtitle">{t.subtitle}</p>
        </div>
        <div className="mod-header-actions">
          <button
            type="button"
            className="mod-btn-secondary"
            disabled={loadingServices || loadingReviews}
            onClick={() => {
              void loadServices();
              void loadReviews();
            }}
          >
            {loadingServices || loadingReviews ? t.refreshing : t.refresh}
          </button>
          <button
            type="button"
            className="mod-btn-secondary"
            onClick={() => setLocale((prev) => (prev === 'en' ? 'vi' : 'en'))}
          >
            {t.langSwitch}
          </button>
        </div>
      </div>

      <div className="mod-kpi-grid" aria-label="Moderation counts">
        <div className="mod-kpi">
          <small>{t.kpiListings}</small>
          <strong>{servicesTotal}</strong>
        </div>
        <div className="mod-kpi">
          <small>{t.kpiReviews}</small>
          <strong>{reviewsTotal}</strong>
        </div>
        <div className="mod-kpi">
          <small>{t.kpiHiddenListings}</small>
          <strong>{hiddenServicesCount}</strong>
        </div>
        <div className="mod-kpi">
          <small>{t.kpiHiddenReviews}</small>
          <strong>{hiddenReviewsCount}</strong>
        </div>
      </div>

      {statusBanner && (
        <p className="mod-status" role="status">
          {statusBanner}
        </p>
      )}
      {conflictBanner && (
        <p className="mod-warning" role="alert">
          {conflictBanner}
        </p>
      )}
      {errorBanner && (
        <p className="mod-error" role="alert">
          {errorBanner}
        </p>
      )}

      <div className="mod-tabs" role="tablist" aria-label="Moderation queues">
        <button
          type="button"
          role="tab"
          className="mod-tab"
          aria-selected={tab === 'services'}
          onClick={() => setTab('services')}
        >
          {t.tabServices} ({servicesTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="mod-tab"
          aria-selected={tab === 'reviews'}
          onClick={() => setTab('reviews')}
        >
          {t.tabReviews} ({reviewsTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="mod-tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          {t.tabHistory} ({audits.length})
        </button>
      </div>

      {tab === 'services' && (
        <section className="mod-card" aria-label={t.tabServices}>
          <div className="mod-card-toolbar">
            <h2>{t.tabServices}</h2>
            <label className="mod-filter-control">
              <span>{t.filterStatus}</span>
              <select
                aria-label={`${t.filterStatus} (${t.tabServices})`}
                value={serviceStatus}
                onChange={(event) => {
                  setServicePage(1);
                  setServiceStatus(event.target.value as ListingQueueFilterStatus | '');
                }}
              >
                <option value="">{t.allStatuses}</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </label>
          </div>

          {loadingServices && (
            <p className="mod-empty" role="status">
              {t.loadingListings}
            </p>
          )}

          {!loadingServices && servicesError && (
            <div className="mod-error" role="alert">
              <p>{servicesError}</p>
              <button
                type="button"
                className="mod-btn-secondary"
                onClick={() => void loadServices()}
              >
                {t.retry}
              </button>
            </div>
          )}

          {!loadingServices && !servicesError && services.length === 0 && (
            <p className="mod-empty">{t.emptyListings}</p>
          )}

          {!loadingServices && !servicesError && services.length > 0 && (
            <ul className="mod-list">
              {services.map((listing) => {
                const isExpanded = Boolean(expandedServiceIds[listing.id]);
                const canModerate = listing.status === 'APPROVED';
                return (
                  <li key={listing.id} className="mod-item">
                    <div className="mod-item-top">
                      <div>
                        <strong>{listing.name}</strong> ·{' '}
                        <span>{listing.kind === 'RESTAURANT' ? t.restaurant : t.hotel}</span>
                      </div>
                      <div className="mod-badges">
                        <span className={`mod-badge mod-badge--${listing.status.toLowerCase()}`}>
                          {listing.status} · v{listing.version}
                        </span>
                        <span
                          className={`mod-badge mod-badge--${listing.visibility.toLowerCase()}`}
                        >
                          {listing.visibility}
                        </span>
                      </div>
                    </div>

                    <p className="mod-item-meta">
                      {listing.region} · {listing.address}
                    </p>

                    <div className="mod-actions">
                      <button
                        type="button"
                        className="mod-btn-secondary"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedServiceIds((prev) => ({
                            ...prev,
                            [listing.id]: !prev[listing.id],
                          }))
                        }
                      >
                        {isExpanded ? t.hideDetails : t.details}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mod-details-box">
                        <p className="mod-item-content">{listing.description}</p>
                        <div>
                          <strong>{t.addressLabel}:</strong> {listing.address}
                        </div>
                        {listing.kind === 'RESTAURANT' &&
                          listing.menuItems &&
                          listing.menuItems.length > 0 && (
                            <div>
                              <strong>{t.menuLabel}:</strong>{' '}
                              {listing.menuItems
                                .map((m) => `${m.name} (${formatVnd(m.priceVnd)})`)
                                .join(', ')}
                            </div>
                          )}
                        {listing.kind === 'HOTEL' &&
                          typeof listing.indicativeNightlyPriceVnd === 'number' && (
                            <div>
                              <strong>{t.nightlyRateLabel}:</strong>{' '}
                              {formatVnd(listing.indicativeNightlyPriceVnd)}
                            </div>
                          )}
                        {listing.websiteUrl && (
                          <div>
                            <strong>{t.websiteLabel}:</strong> {listing.websiteUrl}
                          </div>
                        )}
                        {listing.phone && (
                          <div>
                            <strong>{t.phoneLabel}:</strong> {listing.phone}
                          </div>
                        )}
                        {listing.lastDecisionReason && (
                          <div>
                            <strong>{t.lastDecisionLabel}:</strong> {listing.lastDecisionReason}
                          </div>
                        )}
                        {listing.photoUrls && listing.photoUrls.length > 0 && (
                          <div className="mod-photos">
                            {listing.photoUrls.map((url) => (
                              <img key={url} src={url} alt={listing.name} />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {canModerate ? (
                      <>
                        <label
                          className="mod-reason-field"
                          htmlFor={`mod-svc-reason-${listing.id}`}
                        >
                          <span>{t.reasonLabel}</span>
                          <input
                            id={`mod-svc-reason-${listing.id}`}
                            value={reasons[listing.id] ?? ''}
                            placeholder={t.reasonPlaceholder}
                            disabled={busyId === listing.id}
                            onChange={(event) =>
                              setReasons((prev) => ({
                                ...prev,
                                [listing.id]: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <div className="mod-actions">
                          {listing.visibility === 'VISIBLE' ? (
                            <button
                              type="button"
                              className="mod-btn-danger"
                              disabled={busyId === listing.id}
                              onClick={() => void submitServiceModeration(listing, 'HIDE')}
                            >
                              {busyId === listing.id ? t.saving : t.hideListing}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="mod-btn-primary"
                              disabled={busyId === listing.id}
                              onClick={() => void submitServiceModeration(listing, 'RESTORE')}
                            >
                              {busyId === listing.id ? t.saving : t.restoreListing}
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="mod-item-meta">
                        {listing.status === 'ARCHIVED' ? t.archivedNote : t.ineligibleListingNote}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mod-pagination">
            <span>{t.pageSummary(servicePage, serviceTotalPages, servicesTotal)}</span>
            <div className="mod-actions">
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={servicePage <= 1 || loadingServices}
                onClick={() => setServicePage((p) => Math.max(1, p - 1))}
              >
                {t.prev}
              </button>
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={servicePage >= serviceTotalPages || loadingServices}
                onClick={() => setServicePage((p) => p + 1)}
              >
                {t.next}
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'reviews' && (
        <section className="mod-card" aria-label={t.tabReviews}>
          <div className="mod-card-toolbar">
            <h2>{t.tabReviews}</h2>
            <label className="mod-filter-control">
              <span>{t.filterStatus}</span>
              <select
                aria-label={`${t.filterStatus} (${t.tabReviews})`}
                value={reviewStatus}
                onChange={(event) => {
                  setReviewPage(1);
                  setReviewStatus(event.target.value as ModerationVisibility | '');
                }}
              >
                <option value="">{t.allStatuses}</option>
                <option value="VISIBLE">VISIBLE</option>
                <option value="HIDDEN">HIDDEN</option>
              </select>
            </label>
          </div>

          <p className="mod-item-meta">{t.reviewPrivacyNote}</p>

          {loadingReviews && (
            <p className="mod-empty" role="status">
              {t.loadingReviews}
            </p>
          )}

          {!loadingReviews && reviewsError && (
            <div className="mod-error" role="alert">
              <p>{reviewsError}</p>
              <button
                type="button"
                className="mod-btn-secondary"
                onClick={() => void loadReviews()}
              >
                {t.retry}
              </button>
            </div>
          )}

          {!loadingReviews && !reviewsError && reviews.length === 0 && (
            <p className="mod-empty">{t.emptyReviews}</p>
          )}

          {!loadingReviews && !reviewsError && reviews.length > 0 && (
            <ul className="mod-list">
              {reviews.map((review) => (
                <li key={review.id} className="mod-item">
                  <div className="mod-item-top">
                    <strong>
                      #{review.id} · ★ {review.rating}/5 ({t.reviewTargetLabel}: {review.recordId})
                    </strong>
                    <span className={`mod-badge mod-badge--${review.visibility.toLowerCase()}`}>
                      {review.visibility} · v{review.version}
                    </span>
                  </div>

                  <p className="mod-item-content">{review.content}</p>

                  <label className="mod-reason-field" htmlFor={`mod-rev-reason-${review.id}`}>
                    <span>{t.reasonLabel}</span>
                    <input
                      id={`mod-rev-reason-${review.id}`}
                      value={reasons[review.id] ?? ''}
                      placeholder={t.reasonPlaceholder}
                      disabled={busyId === review.id}
                      onChange={(event) =>
                        setReasons((prev) => ({
                          ...prev,
                          [review.id]: event.target.value,
                        }))
                      }
                    />
                  </label>

                  <div className="mod-actions">
                    {review.visibility === 'VISIBLE' ? (
                      <button
                        type="button"
                        className="mod-btn-danger"
                        disabled={busyId === review.id}
                        onClick={() => void submitReviewModeration(review, 'HIDE')}
                      >
                        {busyId === review.id ? t.saving : t.hideReview}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="mod-btn-primary"
                        disabled={busyId === review.id}
                        onClick={() => void submitReviewModeration(review, 'RESTORE')}
                      >
                        {busyId === review.id ? t.saving : t.restoreReview}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mod-pagination">
            <span>{t.pageSummary(reviewPage, reviewTotalPages, reviewsTotal)}</span>
            <div className="mod-actions">
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={reviewPage <= 1 || loadingReviews}
                onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
              >
                {t.prev}
              </button>
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={reviewPage >= reviewTotalPages || loadingReviews}
                onClick={() => setReviewPage((p) => p + 1)}
              >
                {t.next}
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'history' && (
        <section className="mod-card" aria-label={t.tabHistory}>
          <h2>{t.tabHistory}</h2>
          {audits.length === 0 ? (
            <p className="mod-empty">{t.emptyHistory}</p>
          ) : (
            <ul className="mod-audit-list">
              {audits.map((audit) => (
                <li key={audit.id} className="mod-audit-item">
                  <strong>
                    {audit.action} · {audit.targetType} #{audit.targetId} (v{audit.targetVersion})
                  </strong>
                  <span>
                    {t.transitionPrefix}: {audit.previousState} → {audit.resultingState}
                  </span>
                  {audit.reason && (
                    <span>
                      {t.reasonPrefix}: {audit.reason}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
