import { useMemo, useState } from 'react';
import { ApiFailure } from '../../api';
import { adminApi, formatVnd } from '../api';
import {
  fixtureModerationReviews,
  fixtureProviderProfile,
  fixtureServiceListings,
} from '../fixtures';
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
  initialProviders = [fixtureProviderProfile],
  initialServices = fixtureServiceListings,
  initialReviews = fixtureModerationReviews,
  initialAudits = [],
  simulateStaleConflict = false,
  onExpired,
}: Props) {
  const [tab, setTab] = useState<AdminTab>('providers');
  const [providers, setProviders] = useState<ProviderProfile[]>(initialProviders);
  const [services, setServices] = useState<ServiceListing[]>(initialServices);
  const [reviews, setReviews] = useState<ModerationReview[]>(initialReviews);
  const [audits, setAudits] = useState<DecisionAudit[]>(initialAudits);

  // Preserve reason inputs per target ID (also preserved across stale-version conflict reloads)
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [staleInjectedIds, setStaleInjectedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [conflictMessage, setConflictMessage] = useState('');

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
      <main className="planner-page s3-page" aria-label="Từ chối truy cập Admin">
        <section className="s3-card">
          <h1>Không có quyền truy cập</h1>
          <p className="s3-error" role="alert">
            Chỉ tài khoản quản trị viên (Admin) mới được phép truy cập bảng điều khiển duyệt và kiểm
            duyệt nội dung. Các yêu cầu API không phải Admin cũng bị máy chủ từ chối (403).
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

  function handleError(error: unknown, targetId: string, fallback: string) {
    if (error instanceof ApiFailure && error.status === 401) {
      onExpired?.();
      return;
    }
    if (error instanceof ApiFailure && error.status === 409) {
      setConflictMessage(
        `Phát hiện xung đột phiên bản cũ cho mục ${targetId}. Hệ thống đã tải lại phiên bản mới nhất — lý do bạn đã nhập vẫn được giữ lại để kiểm tra và gửi lại.`,
      );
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
      setErrorMessage('Bắt buộc nhập lý do khi từ chối hồ sơ Provider.');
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
          `Xung đột phiên bản cũ cho hồ sơ "${profile.businessName}" (đã tải lại phiên bản v${nextVersion}). Lý do bạn nhập vẫn được giữ lại — hãy kiểm tra và xác nhận lại.`,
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
          ? `Đã duyệt hồ sơ "${profile.businessName}" (cấp quyền PROVIDER cho chủ sở hữu).`
          : `Đã từ chối hồ sơ "${profile.businessName}".`,
      );
    } catch (error) {
      handleError(error, profile.id, 'Không thể xử lý quyết định cho hồ sơ Provider.');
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
      setErrorMessage('Bắt buộc nhập lý do khi từ chối dịch vụ.');
      return;
    }
    if (action === 'APPROVE') {
      const parent = providers.find((p) => p.id === listing.providerProfileId);
      if (parent && parent.status !== 'APPROVED') {
        setErrorMessage(
          `Không thể duyệt dịch vụ "${listing.name}" vì hồ sơ Provider cha chưa ở trạng thái APPROVED.`,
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
          `Xung đột phiên bản cũ cho dịch vụ "${listing.name}" (đã tải lại phiên bản v${nextVersion}). Lý do bạn nhập vẫn được giữ lại.`,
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
          ? `Đã duyệt dịch vụ "${listing.name}".`
          : `Đã từ chối dịch vụ "${listing.name}".`,
      );
    } catch (error) {
      handleError(error, listing.id, 'Không thể xử lý quyết định cho dịch vụ.');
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
      setErrorMessage('Không thể khôi phục dịch vụ đã lưu trữ (ARCHIVED).');
      return;
    }
    const reason = getReason(listing.id);
    if (!reason) {
      setErrorMessage(`Bắt buộc nhập lý do khi ${action === 'HIDE' ? 'ẩn' : 'khôi phục'} dịch vụ.`);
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
          ? `Đã ẩn dịch vụ "${listing.name}" khỏi danh mục công khai.`
          : `Đã khôi phục hiển thị dịch vụ "${listing.name}".`,
      );
    } catch (error) {
      handleError(error, listing.id, 'Không thể kiểm duyệt dịch vụ.');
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
        `Bắt buộc nhập lý do khi ${action === 'HIDE' ? 'ẩn' : 'khôi phục'} đánh giá.`,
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
          `Xung đột phiên bản cũ cho đánh giá #${review.id} (đã tải lại phiên bản v${nextVersion}). Lý do bạn nhập vẫn được giữ lại.`,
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
          ? `Đã ẩn đánh giá #${review.id}. Điểm trung bình công khai và bản tóm tắt liên quan sẽ được cập nhật lại.`
          : `Đã khôi phục đánh giá #${review.id}. Điểm trung bình và tóm tắt liên quan sẽ được tính lại.`,
      );
    } catch (error) {
      handleError(error, review.id, 'Không thể kiểm duyệt đánh giá.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="planner-page s3-page" aria-label="Bảng điều khiển quản trị Admin">
      <div className="s3-header">
        <div>
          <h1>Admin — Duyệt Provider &amp; Kiểm duyệt nội dung</h1>
          <p className="s3-subtitle">
            Phê duyệt hồ sơ/dịch vụ nhà cung cấp, ẩn hoặc khôi phục nội dung kèm lý do bắt buộc và
            nhật ký kiểm toán đầy đủ.
          </p>
        </div>
      </div>

      <div className="s3-kpi-grid" aria-label="Thống kê hàng đợi chờ xử lý">
        <div className="s3-kpi">
          <small>Hồ sơ Provider chờ duyệt</small>
          <strong>{pendingProviders}</strong>
        </div>
        <div className="s3-kpi">
          <small>Dịch vụ chờ duyệt</small>
          <strong>{pendingServices}</strong>
        </div>
        <div className="s3-kpi">
          <small>Dịch vụ đang ẩn</small>
          <strong>{hiddenServices}</strong>
        </div>
        <div className="s3-kpi">
          <small>Đánh giá đang ẩn</small>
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

      <div className="s3-tabs" role="tablist" aria-label="Hàng đợi quản trị">
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'providers'}
          onClick={() => setTab('providers')}
        >
          Hồ sơ Provider ({providers.length})
        </button>
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'services'}
          onClick={() => setTab('services')}
        >
          Dịch vụ ({services.length})
        </button>
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'reviews'}
          onClick={() => setTab('reviews')}
        >
          Đánh giá ({reviews.length})
        </button>
        <button
          type="button"
          role="tab"
          className="s3-tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          Lịch sử quyết định ({audits.length})
        </button>
      </div>

      {tab === 'providers' && (
        <section className="s3-card" aria-label="Hàng đợi duyệt hồ sơ Provider">
          <h2>Hàng đợi hồ sơ Provider</h2>
          <ul className="s3-list">
            {providers.map((profile) => (
              <li key={profile.id} className="s3-item">
                <div className="s3-card-top">
                  <strong>{profile.businessName}</strong>
                  <span className={`s3-badge s3-badge--${profile.status.toLowerCase()}`}>
                    {profile.status} · v{profile.version}
                  </span>
                </div>
                <p className="s3-item-meta">
                  Địa chỉ: {profile.address} · Email: {profile.contactEmail}
                  {profile.phone ? ` · ĐT: ${profile.phone}` : ''}
                </p>
                {profile.websiteUrl && (
                  <p className="s3-item-meta">Website: {profile.websiteUrl}</p>
                )}
                {profile.status === 'PENDING' && (
                  <>
                    <div className="s3-reason-row">
                      <label htmlFor={`reason-${profile.id}`}>
                        Lý do quyết định (bắt buộc nếu Từ chối)
                      </label>
                      <input
                        id={`reason-${profile.id}`}
                        value={reasons[profile.id] ?? ''}
                        placeholder="Nhập lý do duyệt hoặc từ chối..."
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
                        Duyệt hồ sơ
                      </button>
                      <button
                        type="button"
                        className="s3-btn-danger"
                        disabled={busyId === profile.id}
                        onClick={() => void decideProvider(profile, 'REJECT')}
                      >
                        Từ chối hồ sơ
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'services' && (
        <section className="s3-card" aria-label="Hàng đợi duyệt và kiểm duyệt dịch vụ">
          <h2>Hàng đợi dịch vụ nhà cung cấp</h2>
          <ul className="s3-list">
            {services.map((item) => (
              <li key={item.id} className="s3-item">
                <div className="s3-card-top">
                  <div>
                    <strong>{item.name}</strong> ·{' '}
                    <span>{item.kind === 'RESTAURANT' ? 'Nhà hàng' : 'Khách sạn'}</span>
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
                    Thực đơn:{' '}
                    {item.menuItems.map((m) => `${m.name} (${formatVnd(m.priceVnd)})`).join(', ')}
                  </p>
                )}
                {item.kind === 'HOTEL' && typeof item.indicativeNightlyPriceVnd === 'number' && (
                  <p className="s3-item-meta">
                    Giá tham khảo: {formatVnd(item.indicativeNightlyPriceVnd)} / đêm
                  </p>
                )}
                <div className="s3-reason-row">
                  <label htmlFor={`reason-${item.id}`}>
                    Lý do (bắt buộc cho Từ chối / Ẩn / Khôi phục)
                  </label>
                  <input
                    id={`reason-${item.id}`}
                    value={reasons[item.id] ?? ''}
                    placeholder="Ghi rõ lý do xử lý..."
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
                        Duyệt dịch vụ
                      </button>
                      <button
                        type="button"
                        className="s3-btn-danger"
                        disabled={busyId === item.id}
                        onClick={() => void decideService(item, 'REJECT')}
                      >
                        Từ chối dịch vụ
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
                      Ẩn dịch vụ
                    </button>
                  )}
                  {item.status === 'APPROVED' && item.visibility === 'HIDDEN' && (
                    <button
                      type="button"
                      className="s3-btn-secondary"
                      disabled={busyId === item.id}
                      onClick={() => void moderateService(item, 'RESTORE')}
                    >
                      Khôi phục dịch vụ
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'reviews' && (
        <section className="s3-card" aria-label="Hàng đợi kiểm duyệt đánh giá">
          <h2>Kiểm duyệt đánh giá công khai</h2>
          <p className="s3-item-meta">
            Lưu ý: Chỉ hiển thị nội dung đánh giá công khai (không cấp quyền xem tệp minh chứng
            riêng tư). Ẩn hoặc khôi phục sẽ tự động tính lại điểm trung bình và vô hiệu hóa tóm tắt
            cũ.
          </p>
          <ul className="s3-list">
            {reviews.map((review) => (
              <li key={review.id} className="s3-item">
                <div className="s3-card-top">
                  <strong>
                    Đánh giá #{review.id} · ★ {review.rating}/5 (địa điểm {review.recordId})
                  </strong>
                  <span className={`s3-badge s3-badge--${review.visibility.toLowerCase()}`}>
                    {review.visibility} · v{review.version}
                  </span>
                </div>
                <p>{review.content}</p>
                <div className="s3-reason-row">
                  <label htmlFor={`reason-${review.id}`}>Lý do ẩn / khôi phục (bắt buộc)</label>
                  <input
                    id={`reason-${review.id}`}
                    value={reasons[review.id] ?? ''}
                    placeholder="Nhập lý do kiểm duyệt..."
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
                      Ẩn đánh giá
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="s3-btn-secondary"
                      disabled={busyId === review.id}
                      onClick={() => void moderateReview(review, 'RESTORE')}
                    >
                      Khôi phục đánh giá
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'history' && (
        <section className="s3-card" aria-label="Lịch sử quyết định kiểm duyệt">
          <h2>Lịch sử quyết định ({audits.length})</h2>
          {audits.length === 0 ? (
            <p className="s3-item-meta">Chưa có quyết định nào được ghi nhận trong phiên này.</p>
          ) : (
            <ul className="s3-audit-list">
              {audits.map((audit) => (
                <li key={audit.id} className="s3-audit-item">
                  <strong>
                    {audit.action} · {audit.targetType} #{audit.targetId} (v{audit.targetVersion})
                  </strong>
                  <span>
                    Trạng thái: {audit.previousState} → {audit.resultingState}
                  </span>
                  {audit.reason && <span>Lý do: {audit.reason}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
