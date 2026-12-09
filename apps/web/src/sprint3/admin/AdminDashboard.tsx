import { useEffect, useMemo, useState } from 'react';
import { ApiFailure } from '../../api';
import { adminApi, formatVnd } from '../api';
import {
  fixtureModerationReviews,
  fixtureProviderProfile,
  fixtureServiceListings,
} from '../fixtures';
import { useI18n } from '../../i18n/useI18n';
import { adminTranslations, t, translateServiceKind, tx } from '../../i18n/sprint3Translations';
import type { DecisionAudit, ModerationReview, ProviderProfile, ServiceListing } from '../types';
import '../provider/provider-admin.css';

type AdminTab = 'providers' | 'services' | 'reviews' | 'history';

let localAuditCounter = 1;

function createLocalDecision(params: {
  actorUserId: string;
  targetType: DecisionAudit['targetType'];
  targetId: string;
  nextVersion: number;
  action: DecisionAudit['action'];
  reason: string | null;
  previousState: string;
  resultingState: string;
}) {
  const audit: DecisionAudit = {
    id: `aud-${localAuditCounter++}`,
    actorUserId: params.actorUserId,
    targetType: params.targetType,
    targetId: params.targetId,
    targetVersion: params.nextVersion,
    action: params.action,
    reason: params.reason,
    decidedAt: new Date().toISOString(),
    previousState: params.previousState,
    resultingState: params.resultingState,
  };
  return { targetId: params.targetId, version: params.nextVersion, audit };
}

type Props = {
  actorUserId?: string;
  isAdmin: boolean;
  useLiveApi?: boolean;
  initialProviders?: ProviderProfile[];
  initialServices?: ServiceListing[];
  initialReviews?: ModerationReview[];
  initialAudits?: DecisionAudit[];
  simulateStaleConflict?: boolean;
  onExpired?: () => void;
};

export function AdminDashboard({
  actorUserId = 'admin-1',
  isAdmin,
  useLiveApi = false,
  initialProviders,
  initialServices = useLiveApi ? [] : fixtureServiceListings,
  initialReviews = useLiveApi ? [] : fixtureModerationReviews,
  initialAudits = [],
  simulateStaleConflict = false,
  onExpired,
}: Props) {
  const { language } = useI18n();
  const [tab, setTab] = useState<AdminTab>('providers');
  const [providers, setProviders] = useState<ProviderProfile[]>(
    () => initialProviders ?? (useLiveApi ? [] : [fixtureProviderProfile]),
  );
  const [services, setServices] = useState<ServiceListing[]>(initialServices);
  const [reviews, setReviews] = useState<ModerationReview[]>(initialReviews);
  const [audits, setAudits] = useState<DecisionAudit[]>(initialAudits);
  const [expandedProviderId, setExpandedProviderId] = useState<string | null>(null);

  // Preserve reason inputs per target ID (also preserved across stale-version conflict reloads)
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [staleInjectedIds, setStaleInjectedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [conflictMessage, setConflictMessage] = useState('');

  useEffect(() => {
    if (!useLiveApi && initialProviders !== undefined) {
      setProviders(initialProviders);
    }
  }, [useLiveApi, initialProviders]);

  useEffect(() => {
    if (!useLiveApi || !isAdmin) return;
    let active = true;
    void Promise.allSettled([
      adminApi.listProviders(),
      adminApi.listServices(),
      adminApi.listReviews(),
    ]).then(([provRes, svcRes, revRes]) => {
      if (!active) return;
      const results = [provRes, svcRes, revRes];
      for (const res of results) {
        if (res.status === 'rejected' && res.reason instanceof ApiFailure) {
          if (res.reason.status === 401) {
            onExpired?.();
            return;
          }
          if (res.reason.status === 403) {
            setErrorMessage(t(language, adminTranslations.serverForbiddenError));
            return;
          }
        }
      }
      if (provRes.status === 'fulfilled' && Array.isArray(provRes.value?.items)) {
        setProviders(provRes.value.items);
      }
      if (svcRes.status === 'fulfilled' && Array.isArray(svcRes.value?.items)) {
        setServices(svcRes.value.items);
      }
      if (revRes.status === 'fulfilled' && Array.isArray(revRes.value?.items)) {
        setReviews(revRes.value.items);
      }
    });
    return () => {
      active = false;
    };
  }, [useLiveApi, isAdmin, language, onExpired]);

  const pendingProviders = useMemo(
    () => providers.filter((p) => p.status === 'PENDING').length,
    [providers],
  );
  const pendingServices = useMemo(
    () => services.filter((s) => s.status === 'PENDING').length,
    [services],
  );
  const hiddenServices = useMemo(
    () => services.filter((s) => s.visibility === 'HIDDEN').length,
    [services],
  );
  const hiddenReviews = useMemo(
    () => reviews.filter((r) => r.visibility === 'HIDDEN').length,
    [reviews],
  );

  if (!isAdmin) {
    return (
      <main
        className="planner-page s3-page"
        aria-label={tx(language, 'Admin access denied', 'Từ chối truy cập Admin')}
      >
        <section className="s3-card">
          <h1>{tx(language, 'Access Denied', 'Không có quyền truy cập')}</h1>
          <p className="s3-error" role="alert">
            {tx(
              language,
              'Only Admin accounts can access the Management approval and moderation console. Non-Admin API requests are also rejected by the server (403).',
              'Chỉ tài khoản quản trị viên (Admin) mới được phép truy cập bảng điều khiển duyệt và kiểm duyệt nội dung. Các yêu cầu API không phải Admin cũng bị máy chủ từ chối (403).',
            )}
          </p>
        </section>
      </main>
    );
  }

  function getReason(targetId: string): string {
    return (reasons[targetId] ?? '').trim();
  }

  function clearReason(targetId: string) {
    setReasons((prev) => ({ ...prev, [targetId]: '' }));
  }

  async function refreshAffectedTarget(
    targetType: DecisionAudit['targetType'],
    targetId: string,
  ): Promise<number | null> {
    if (!useLiveApi) return null;
    if (targetType === 'PROFILE') {
      const page = await adminApi.listProviders();
      setProviders(page.items);
      return page.items.find((item) => item.id === targetId)?.version ?? null;
    }
    if (targetType === 'LISTING') {
      const page = await adminApi.listServices();
      setServices(page.items);
      return page.items.find((item) => item.id === targetId)?.version ?? null;
    }
    const page = await adminApi.listReviews();
    setReviews(page.items);
    return page.items.find((item) => item.id === targetId)?.version ?? null;
  }

  async function handleError(
    error: unknown,
    targetType: DecisionAudit['targetType'],
    targetId: string,
    fallback: string,
  ) {
    if (error instanceof ApiFailure && error.status === 401) {
      onExpired?.();
      return;
    }
    if (error instanceof ApiFailure && error.status === 409) {
      try {
        const refreshedVersion = await refreshAffectedTarget(targetType, targetId);
        const versionTag = refreshedVersion !== null ? ` (v${refreshedVersion})` : '';
        setConflictMessage(
          tx(
            language,
            `Stale version conflict detected for ${targetId}${versionTag}. The latest record has been loaded — your entered reason was kept so you can review and retry.`,
            `Phát hiện xung đột phiên bản cũ cho mục ${targetId}${versionTag}. Hệ thống đã tải lại phiên bản mới nhất — lý do bạn đã nhập vẫn được giữ lại để kiểm tra và gửi lại.`,
          ),
        );
      } catch {
        setErrorMessage(
          tx(
            language,
            `Stale version conflict detected for ${targetId}, and the latest record could not be reloaded. Your entered reason was kept.`,
            `Phát hiện xung đột phiên bản cũ cho mục ${targetId}, nhưng không thể tải lại bản ghi mới nhất. Lý do bạn đã nhập vẫn được giữ lại.`,
          ),
        );
      }
      return;
    }
    setErrorMessage(error instanceof Error ? error.message : fallback);
  }

  function shouldSimulateConflictOnce(targetId: string): boolean {
    if (!simulateStaleConflict || staleInjectedIds[targetId]) return false;
    setStaleInjectedIds((prev) => ({ ...prev, [targetId]: true }));
    return true;
  }

  async function decideProvider(profile: ProviderProfile, action: 'APPROVE' | 'REJECT') {
    if (busyId) return;
    setErrorMessage('');
    setStatusMessage('');
    setConflictMessage('');
    const reason = getReason(profile.id);
    if (action === 'REJECT' && !reason) {
      setErrorMessage(t(language, adminTranslations.rejectProfileReasonError));
      return;
    }
    setBusyId(profile.id);
    try {
      if (shouldSimulateConflictOnce(profile.id)) {
        const nextVersion = profile.version + 1;
        setProviders((prev) =>
          prev.map((item) => (item.id === profile.id ? { ...item, version: nextVersion } : item)),
        );
        setConflictMessage(
          tx(
            language,
            `Stale version conflict for profile "${profile.businessName}" (reloaded v${nextVersion}). Your entered reason was kept — please review and retry.`,
            `Xung đột phiên bản cũ cho hồ sơ "${profile.businessName}" (đã tải lại phiên bản v${nextVersion}). Lý do bạn nhập vẫn được giữ lại — hãy kiểm tra và xác nhận lại.`,
          ),
        );
        return;
      }

      const resultingState = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      const result = useLiveApi
        ? await adminApi.decideProvider(profile.id, {
            expectedVersion: profile.version,
            action,
            ...(reason ? { reason } : {}),
          })
        : createLocalDecision({
            actorUserId,
            targetType: 'PROFILE',
            targetId: profile.id,
            nextVersion: profile.version + 1,
            action,
            reason: reason || null,
            previousState: profile.status,
            resultingState,
          });

      setProviders((prev) =>
        prev.map((item) =>
          item.id === profile.id
            ? {
                ...item,
                status: resultingState,
                version: result.version,
                lastDecisionReason: reason || null,
                updatedAt: result.audit.decidedAt,
              }
            : item,
        ),
      );
      setAudits((prev) => [result.audit, ...prev]);
      clearReason(profile.id);
      setStatusMessage(
        action === 'APPROVE'
          ? tx(
              language,
              `Approved profile "${profile.businessName}" (PROVIDER role granted to owner).`,
              `Đã duyệt hồ sơ "${profile.businessName}" (cấp quyền PROVIDER cho chủ sở hữu).`,
            )
          : tx(
              language,
              `Rejected profile "${profile.businessName}".`,
              `Đã từ chối hồ sơ "${profile.businessName}".`,
            ),
      );
    } catch (error) {
      await handleError(
        error,
        'PROFILE',
        profile.id,
        tx(
          language,
          'Could not process decision for business profile.',
          'Không thể xử lý quyết định cho hồ sơ Provider.',
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function decideService(listing: ServiceListing, action: 'APPROVE' | 'REJECT') {
    if (busyId) return;
    setErrorMessage('');
    setStatusMessage('');
    setConflictMessage('');
    const reason = getReason(listing.id);
    if (action === 'REJECT' && !reason) {
      setErrorMessage(t(language, adminTranslations.rejectServiceReasonError));
      return;
    }
    if (action === 'APPROVE') {
      const parent = providers.find((p) => p.id === listing.providerProfileId);
      if (parent && parent.status !== 'APPROVED') {
        setErrorMessage(
          tx(
            language,
            `Cannot approve service "${listing.name}" because its parent business profile is not APPROVED yet.`,
            `Không thể duyệt dịch vụ "${listing.name}" vì hồ sơ Provider cha chưa ở trạng thái APPROVED.`,
          ),
        );
        return;
      }
    }
    setBusyId(listing.id);
    try {
      if (shouldSimulateConflictOnce(listing.id)) {
        const nextVersion = listing.version + 1;
        setServices((prev) =>
          prev.map((item) => (item.id === listing.id ? { ...item, version: nextVersion } : item)),
        );
        setConflictMessage(
          tx(
            language,
            `Stale version conflict for service "${listing.name}" (reloaded v${nextVersion}). Your entered reason was kept.`,
            `Xung đột phiên bản cũ cho dịch vụ "${listing.name}" (đã tải lại phiên bản v${nextVersion}). Lý do bạn nhập vẫn được giữ lại.`,
          ),
        );
        return;
      }

      const resultingState = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      const result = useLiveApi
        ? await adminApi.decideService(listing.id, {
            expectedVersion: listing.version,
            action,
            ...(reason ? { reason } : {}),
          })
        : createLocalDecision({
            actorUserId,
            targetType: 'LISTING',
            targetId: listing.id,
            nextVersion: listing.version + 1,
            action,
            reason: reason || null,
            previousState: listing.status,
            resultingState,
          });

      setServices((prev) =>
        prev.map((item) =>
          item.id === listing.id
            ? {
                ...item,
                status: resultingState,
                version: result.version,
                lastDecisionReason: reason || null,
                updatedAt: result.audit.decidedAt,
              }
            : item,
        ),
      );
      setAudits((prev) => [result.audit, ...prev]);
      clearReason(listing.id);
      setStatusMessage(
        action === 'APPROVE'
          ? tx(
              language,
              `Approved service "${listing.name}".`,
              `Đã duyệt dịch vụ "${listing.name}".`,
            )
          : tx(
              language,
              `Rejected service "${listing.name}".`,
              `Đã từ chối dịch vụ "${listing.name}".`,
            ),
      );
    } catch (error) {
      await handleError(
        error,
        'LISTING',
        listing.id,
        tx(
          language,
          'Could not process decision for listing.',
          'Không thể xử lý quyết định cho dịch vụ.',
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function moderateService(listing: ServiceListing, action: 'HIDE' | 'RESTORE') {
    if (busyId) return;
    setErrorMessage('');
    setStatusMessage('');
    setConflictMessage('');
    if (listing.status === 'ARCHIVED') {
      setErrorMessage(t(language, adminTranslations.archivedRestoreError));
      return;
    }
    const reason = getReason(listing.id);
    if (!reason) {
      setErrorMessage(
        action === 'HIDE'
          ? tx(
              language,
              'A reason is required when hiding a service.',
              'Bắt buộc nhập lý do khi ẩn dịch vụ.',
            )
          : tx(
              language,
              'A reason is required when restoring a service.',
              'Bắt buộc nhập lý do khi khôi phục dịch vụ.',
            ),
      );
      return;
    }
    setBusyId(listing.id);
    try {
      const nextVisibility = action === 'HIDE' ? 'HIDDEN' : 'VISIBLE';
      const result = useLiveApi
        ? await adminApi.moderateService(listing.id, {
            expectedVersion: listing.version,
            action,
            reason,
          })
        : createLocalDecision({
            actorUserId,
            targetType: 'LISTING',
            targetId: listing.id,
            nextVersion: listing.version + 1,
            action,
            reason,
            previousState: listing.visibility,
            resultingState: nextVisibility,
          });

      setServices((prev) =>
        prev.map((item) =>
          item.id === listing.id
            ? {
                ...item,
                visibility: nextVisibility,
                version: result.version,
                updatedAt: result.audit.decidedAt,
              }
            : item,
        ),
      );
      setAudits((prev) => [result.audit, ...prev]);
      clearReason(listing.id);
      setStatusMessage(
        action === 'HIDE'
          ? tx(
              language,
              `Hidden service "${listing.name}" from the public catalog.`,
              `Đã ẩn dịch vụ "${listing.name}" khỏi danh mục công khai.`,
            )
          : tx(
              language,
              `Restored public visibility for service "${listing.name}".`,
              `Đã khôi phục hiển thị dịch vụ "${listing.name}".`,
            ),
      );
    } catch (error) {
      await handleError(
        error,
        'LISTING',
        listing.id,
        tx(language, 'Could not moderate listing.', 'Không thể kiểm duyệt dịch vụ.'),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function moderateReview(review: ModerationReview, action: 'HIDE' | 'RESTORE') {
    if (busyId) return;
    setErrorMessage('');
    setStatusMessage('');
    setConflictMessage('');
    const reason = getReason(review.id);
    if (!reason) {
      setErrorMessage(
        action === 'HIDE'
          ? tx(
              language,
              'A reason is required when hiding a review.',
              'Bắt buộc nhập lý do khi ẩn đánh giá.',
            )
          : tx(
              language,
              'A reason is required when restoring a review.',
              'Bắt buộc nhập lý do khi khôi phục đánh giá.',
            ),
      );
      return;
    }
    setBusyId(review.id);
    try {
      if (shouldSimulateConflictOnce(review.id)) {
        const nextVersion = review.version + 1;
        setReviews((prev) =>
          prev.map((item) => (item.id === review.id ? { ...item, version: nextVersion } : item)),
        );
        setConflictMessage(
          tx(
            language,
            `Stale version conflict for review #${review.id} (reloaded v${nextVersion}). Your entered reason was kept.`,
            `Xung đột phiên bản cũ cho đánh giá #${review.id} (đã tải lại phiên bản v${nextVersion}). Lý do bạn nhập vẫn được giữ lại.`,
          ),
        );
        return;
      }

      const nextVisibility = action === 'HIDE' ? 'HIDDEN' : 'VISIBLE';
      const result = useLiveApi
        ? await adminApi.moderateReview(review.id, {
            expectedVersion: review.version,
            action,
            reason,
          })
        : createLocalDecision({
            actorUserId,
            targetType: 'REVIEW',
            targetId: review.id,
            nextVersion: review.version + 1,
            action,
            reason,
            previousState: review.visibility,
            resultingState: nextVisibility,
          });

      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id
            ? { ...item, visibility: nextVisibility, version: result.version }
            : item,
        ),
      );
      setAudits((prev) => [result.audit, ...prev]);
      clearReason(review.id);
      setStatusMessage(
        action === 'HIDE'
          ? tx(
              language,
              `Hidden review #${review.id}. Public average rating and related summaries will be recalculated.`,
              `Đã ẩn đánh giá #${review.id}. Điểm trung bình công khai và bản tóm tắt liên quan sẽ được cập nhật lại.`,
            )
          : tx(
              language,
              `Restored review #${review.id}. Public average rating and related summaries will be recalculated.`,
              `Đã khôi phục đánh giá #${review.id}. Điểm trung bình và tóm tắt liên quan sẽ được tính lại.`,
            ),
      );
    } catch (error) {
      await handleError(
        error,
        'REVIEW',
        review.id,
        tx(language, 'Could not moderate review.', 'Không thể kiểm duyệt đánh giá.'),
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main
      className="planner-page s3-page"
      aria-label={tx(language, 'Admin Management Dashboard', 'Bảng điều khiển quản trị Admin')}
    >
      <div className="s3-header">
        <div>
          <h1>
            {tx(
              language,
              'Management — Approvals & Content Moderation',
              'Quản lý — Duyệt hồ sơ & Kiểm duyệt nội dung',
            )}
          </h1>
          <p className="s3-subtitle">
            {tx(
              language,
              'Review submitted business profiles and listings, hide or restore content with required reasons, and track audit history.',
              'Phê duyệt hồ sơ/dịch vụ nhà cung cấp, ẩn hoặc khôi phục nội dung kèm lý do bắt buộc và nhật ký kiểm toán đầy đủ.',
            )}
          </p>
        </div>
      </div>

      <div
        className="s3-kpi-grid"
        aria-label={tx(language, 'Pending queue summary', 'Thống kê hàng đợi chờ xử lý')}
      >
        <div className="s3-kpi">
          <small>{tx(language, 'Profiles pending review', 'Hồ sơ Provider chờ duyệt')}</small>
          <strong>{pendingProviders}</strong>
        </div>
        <div className="s3-kpi">
          <small>{tx(language, 'Services pending review', 'Dịch vụ chờ duyệt')}</small>
          <strong>{pendingServices}</strong>
        </div>
        <div className="s3-kpi">
          <small>{tx(language, 'Hidden services', 'Dịch vụ đang ẩn')}</small>
          <strong>{hiddenServices}</strong>
        </div>
        <div className="s3-kpi">
          <small>{tx(language, 'Hidden reviews', 'Đánh giá đang ẩn')}</small>
          <strong>{hiddenReviews}</strong>
        </div>
      </div>

      {statusMessage && (
        <p className="s3-status" role="status">
          {statusMessage}
        </p>
      )}
      {conflictMessage && (
        <p className="s3-warning" role="alert">
          {conflictMessage}
        </p>
      )}
      {errorMessage && (
        <p className="s3-error" role="alert">
          {errorMessage}
        </p>
      )}

      <div
        className="s3-tabs"
        role="tablist"
        aria-label={tx(language, 'Management queues', 'Hàng đợi quản trị')}
      >
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'providers'}
          onClick={() => setTab('providers')}
        >
          {tx(
            language,
            `Business profiles (${providers.length})`,
            `Hồ sơ Provider (${providers.length})`,
          )}
        </button>
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'services'}
          onClick={() => setTab('services')}
        >
          {tx(language, `Services (${services.length})`, `Dịch vụ (${services.length})`)}
        </button>
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'reviews'}
          onClick={() => setTab('reviews')}
        >
          {tx(language, `Reviews (${reviews.length})`, `Đánh giá (${reviews.length})`)}
        </button>
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          {tx(
            language,
            `Decision history (${audits.length})`,
            `Lịch sử quyết định (${audits.length})`,
          )}
        </button>
      </div>

      {tab === 'providers' && (
        <section
          className="s3-card"
          aria-label={tx(
            language,
            'Business profile approval queue',
            'Hàng đợi duyệt hồ sơ Provider',
          )}
        >
          <h2>{t(language, adminTranslations.providerQueueTitle)}</h2>
          {providers.length === 0 ? (
            <p className="s3-item-meta">{t(language, adminTranslations.emptyProviders)}</p>
          ) : (
            <ul className="s3-list">
              {providers.map((profile) => {
                const detailsOpen = expandedProviderId === profile.id;
                return (
                  <li key={profile.id} className="s3-item">
                    <div className="s3-card-top">
                      <strong>{profile.businessName}</strong>
                      <div className="s3-actions">
                        <button
                          type="button"
                          className="s3-btn-secondary"
                          aria-expanded={detailsOpen}
                          onClick={() =>
                            setExpandedProviderId((current) =>
                              current === profile.id ? null : profile.id,
                            )
                          }
                        >
                          {detailsOpen
                            ? tx(language, 'Hide details', 'Ẩn chi tiết')
                            : tx(language, 'Details', 'Chi tiết')}
                        </button>
                        <span className={`s3-badge s3-badge--${profile.status.toLowerCase()}`}>
                          {profile.status} · v{profile.version}
                        </span>
                      </div>
                    </div>
                    <p className="s3-item-meta">
                      {tx(language, 'Address:', 'Địa chỉ:')} {profile.address} · Email:{' '}
                      {profile.contactEmail}
                      {profile.phone ? ` · ${tx(language, 'Phone:', 'ĐT:')} ${profile.phone}` : ''}
                    </p>
                    {profile.websiteUrl && (
                      <p className="s3-item-meta">Website: {profile.websiteUrl}</p>
                    )}

                    {detailsOpen && (
                      <div
                        className="s3-details-box"
                        role="region"
                        aria-label={tx(
                          language,
                          `Details for ${profile.businessName}`,
                          `Chi tiết ${profile.businessName}`,
                        )}
                        style={{
                          marginTop: '10px',
                          padding: '12px',
                          borderRadius: '10px',
                          background: '#f7faf8',
                          border: '1px solid #d4e3d9',
                        }}
                      >
                        <dl style={{ margin: 0, display: 'grid', gap: '6px' }}>
                          <div>
                            <dt style={{ fontWeight: 600 }}>
                              {tx(language, 'Business name', 'Tên cơ sở')}
                            </dt>
                            <dd style={{ margin: 0 }}>{profile.businessName}</dd>
                          </div>
                          <div>
                            <dt style={{ fontWeight: 600 }}>
                              {tx(language, 'Address', 'Địa chỉ')}
                            </dt>
                            <dd style={{ margin: 0 }}>{profile.address}</dd>
                          </div>
                          <div>
                            <dt style={{ fontWeight: 600 }}>Email</dt>
                            <dd style={{ margin: 0 }}>{profile.contactEmail}</dd>
                          </div>
                          <div>
                            <dt style={{ fontWeight: 600 }}>
                              {tx(language, 'Phone', 'Số điện thoại')}
                            </dt>
                            <dd style={{ margin: 0 }}>
                              {profile.phone || tx(language, 'Not provided', 'Chưa cung cấp')}
                            </dd>
                          </div>
                          <div>
                            <dt style={{ fontWeight: 600 }}>Website</dt>
                            <dd style={{ margin: 0 }}>
                              {profile.websiteUrl || tx(language, 'Not provided', 'Chưa cung cấp')}
                            </dd>
                          </div>
                          <div>
                            <dt style={{ fontWeight: 600 }}>
                              {tx(
                                language,
                                `Submitted photos (${profile.photoUrls?.length ?? 0})`,
                                `Ảnh đã gửi (${profile.photoUrls?.length ?? 0})`,
                              )}
                            </dt>
                            <dd style={{ margin: '4px 0 0' }}>
                              {profile.photoUrls && profile.photoUrls.length > 0 ? (
                                <div
                                  style={{
                                    display: 'grid',
                                    gap: '8px',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                                  }}
                                >
                                  {profile.photoUrls.map((url, idx) => (
                                    <div key={`${profile.id}-photo-${idx}`}>
                                      <img
                                        src={url}
                                        alt={`${profile.businessName} ${idx + 1}`}
                                        style={{
                                          width: '100%',
                                          height: '90px',
                                          objectFit: 'cover',
                                          borderRadius: '8px',
                                          display: 'block',
                                        }}
                                      />
                                      <small style={{ wordBreak: 'break-all' }}>{url}</small>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span>
                                  {tx(language, 'No photos submitted.', 'Chưa có ảnh gửi kèm.')}
                                </span>
                              )}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    )}

                    {profile.status === 'PENDING' && (
                      <>
                        <div className="s3-reason-row">
                          <label htmlFor={`reason-${profile.id}`}>
                            {tx(
                              language,
                              'Decision reason (required when rejecting)',
                              'Lý do quyết định (bắt buộc nếu Từ chối)',
                            )}
                          </label>
                          <input
                            id={`reason-${profile.id}`}
                            value={reasons[profile.id] ?? ''}
                            placeholder={tx(
                              language,
                              'Enter approval or rejection reason...',
                              'Nhập lý do duyệt hoặc từ chối...',
                            )}
                            disabled={busyId === profile.id}
                            onChange={(event) =>
                              setReasons((prev) => ({ ...prev, [profile.id]: event.target.value }))
                            }
                          />
                        </div>
                        <div className="s3-actions">
                          <button
                            type="button"
                            className="s3-btn-primary"
                            disabled={busyId === profile.id}
                            onClick={() => void decideProvider(profile, 'APPROVE')}
                          >
                            {tx(language, 'Approve profile', 'Duyệt hồ sơ')}
                          </button>
                          <button
                            type="button"
                            className="s3-btn-danger"
                            disabled={busyId === profile.id}
                            onClick={() => void decideProvider(profile, 'REJECT')}
                          >
                            {tx(language, 'Reject profile', 'Từ chối hồ sơ')}
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'services' && (
        <section className="s3-card" aria-label={t(language, adminTranslations.serviceQueueAria)}>
          <h2>{t(language, adminTranslations.serviceQueueTitle)}</h2>
          {services.length === 0 ? (
            <p className="s3-item-meta">{t(language, adminTranslations.emptyServices)}</p>
          ) : (
            <ul className="s3-list">
              {services.map((item) => (
                <li key={item.id} className="s3-item">
                  <div className="s3-card-top">
                    <div>
                      <strong>{item.name}</strong> ·{' '}
                      <span>{translateServiceKind(item.kind, language)}</span>
                    </div>
                    <div className="s3-actions">
                      <span className={`s3-badge s3-badge--${item.status.toLowerCase()}`}>
                        {item.status} · v{item.version}
                      </span>
                      <span className={`s3-badge s3-badge--${item.visibility.toLowerCase()}`}>
                        {item.visibility}
                      </span>
                    </div>
                  </div>
                  <p className="s3-item-meta">
                    {item.region} · {item.address}
                  </p>
                  {item.kind === 'RESTAURANT' && item.menuItems && item.menuItems.length > 0 && (
                    <p className="s3-item-meta">
                      {t(language, adminTranslations.menuPrefix)}{' '}
                      {item.menuItems.map((m) => `${m.name} (${formatVnd(m.priceVnd)})`).join(', ')}
                    </p>
                  )}
                  {item.kind === 'HOTEL' && typeof item.indicativeNightlyPriceVnd === 'number' && (
                    <p className="s3-item-meta">
                      {t(language, adminTranslations.indicativePricePrefix)}{' '}
                      {formatVnd(item.indicativeNightlyPriceVnd)}{' '}
                      {t(language, adminTranslations.perNight)}
                    </p>
                  )}
                  <div className="s3-reason-row">
                    <label htmlFor={`reason-${item.id}`}>
                      {t(language, adminTranslations.serviceReasonLabel)}
                    </label>
                    <input
                      id={`reason-${item.id}`}
                      value={reasons[item.id] ?? ''}
                      placeholder={t(language, adminTranslations.serviceReasonPlaceholder)}
                      disabled={busyId === item.id}
                      onChange={(event) =>
                        setReasons((prev) => ({ ...prev, [item.id]: event.target.value }))
                      }
                    />
                  </div>
                  <div className="s3-actions">
                    {item.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          className="s3-btn-primary"
                          disabled={busyId === item.id}
                          onClick={() => void decideService(item, 'APPROVE')}
                        >
                          {t(language, adminTranslations.approveService)}
                        </button>
                        <button
                          type="button"
                          className="s3-btn-danger"
                          disabled={busyId === item.id}
                          onClick={() => void decideService(item, 'REJECT')}
                        >
                          {t(language, adminTranslations.rejectService)}
                        </button>
                      </>
                    )}
                    {item.status === 'APPROVED' && item.visibility === 'VISIBLE' && (
                      <button
                        type="button"
                        className="s3-btn-danger"
                        disabled={busyId === item.id}
                        onClick={() => void moderateService(item, 'HIDE')}
                      >
                        {t(language, adminTranslations.hideService)}
                      </button>
                    )}
                    {item.status === 'APPROVED' && item.visibility === 'HIDDEN' && (
                      <button
                        type="button"
                        className="s3-btn-secondary"
                        disabled={busyId === item.id}
                        onClick={() => void moderateService(item, 'RESTORE')}
                      >
                        {t(language, adminTranslations.restoreService)}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'reviews' && (
        <section className="s3-card" aria-label={t(language, adminTranslations.reviewQueueAria)}>
          <h2>{t(language, adminTranslations.reviewQueueTitle)}</h2>
          <p className="s3-item-meta">{t(language, adminTranslations.reviewModerationNote)}</p>
          {reviews.length === 0 ? (
            <p className="s3-item-meta">{t(language, adminTranslations.emptyReviews)}</p>
          ) : (
            <ul className="s3-list">
              {reviews.map((review) => (
                <li key={review.id} className="s3-item">
                  <div className="s3-card-top">
                    <strong>
                      {tx(
                        language,
                        `Review #${review.id} · ★ ${review.rating}/5 (place ${review.recordId})`,
                        `Đánh giá #${review.id} · ★ ${review.rating}/5 (địa điểm ${review.recordId})`,
                      )}
                    </strong>
                    <span className={`s3-badge s3-badge--${review.visibility.toLowerCase()}`}>
                      {review.visibility} · v{review.version}
                    </span>
                  </div>
                  <p>{review.content}</p>
                  <div className="s3-reason-row">
                    <label htmlFor={`reason-${review.id}`}>
                      {t(language, adminTranslations.reviewReasonLabel)}
                    </label>
                    <input
                      id={`reason-${review.id}`}
                      value={reasons[review.id] ?? ''}
                      placeholder={t(language, adminTranslations.reviewReasonPlaceholder)}
                      disabled={busyId === review.id}
                      onChange={(event) =>
                        setReasons((prev) => ({ ...prev, [review.id]: event.target.value }))
                      }
                    />
                  </div>
                  <div className="s3-actions">
                    {review.visibility === 'VISIBLE' ? (
                      <button
                        type="button"
                        className="s3-btn-danger"
                        disabled={busyId === review.id}
                        onClick={() => void moderateReview(review, 'HIDE')}
                      >
                        {t(language, adminTranslations.hideReview)}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="s3-btn-secondary"
                        disabled={busyId === review.id}
                        onClick={() => void moderateReview(review, 'RESTORE')}
                      >
                        {t(language, adminTranslations.restoreReview)}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'history' && (
        <section className="s3-card" aria-label={t(language, adminTranslations.historyAria)}>
          <h2>
            {tx(
              language,
              `Decision history (${audits.length})`,
              `Lịch sử quyết định (${audits.length})`,
            )}
          </h2>
          {audits.length === 0 ? (
            <p className="s3-item-meta">{t(language, adminTranslations.emptyHistory)}</p>
          ) : (
            <ul className="s3-audit-list">
              {audits.map((audit) => (
                <li key={audit.id} className="s3-audit-item">
                  <strong>
                    {audit.action} · {audit.targetType} #{audit.targetId} (v{audit.targetVersion})
                  </strong>
                  <span>
                    {t(language, adminTranslations.statePrefix)} {audit.previousState} →{' '}
                    {audit.resultingState}
                  </span>
                  {audit.reason && (
                    <span>
                      {t(language, adminTranslations.reasonPrefix)} {audit.reason}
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
