import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiFailure } from '../api';
import type { User } from '../api';
import { useI18n } from '../i18n/useI18n';
import { ProviderProfileForm } from './ProviderProfileForm';
import type { ProviderProfileRecord } from './ProviderProfileForm';
import { ProviderServicesPanel } from './ProviderServicesPanel';
import './provider-workspace.css';

type ProviderTab = 'profile' | 'listings';

type Props = {
  user?: User;
  onExpired?: () => void;
  onRefreshUser?: () => Promise<void> | void;
};

export function ProviderWorkspace({ user, onExpired, onRefreshUser }: Props) {
  const { language, pick } = useI18n();
  const [profile, setProfile] = useState<ProviderProfileRecord | null | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<ProviderTab>(
    user?.role === 'PROVIDER' ? 'listings' : 'profile',
  );
  const syncedRoleRef = useRef(false);
  const profileSectionRef = useRef<HTMLDivElement>(null);
  const userRoleRef = useRef(user?.role);
  const onRefreshUserRef = useRef(onRefreshUser);

  useEffect(() => {
    userRoleRef.current = user?.role;
  }, [user?.role]);

  useEffect(() => {
    onRefreshUserRef.current = onRefreshUser;
  }, [onRefreshUser]);

  const handleProfileChange = useCallback((next: ProviderProfileRecord | null) => {
    setProfile(next);
    if (
      next?.status === 'APPROVED' &&
      userRoleRef.current === 'TRAVELER' &&
      !syncedRoleRef.current
    ) {
      syncedRoleRef.current = true;
      void onRefreshUserRef.current?.();
    }
  }, []);

  // When opening directly on the listings tab (e.g. existing PROVIDER), still read profile status
  // once so the guided step header accurately shows verification status.
  useEffect(() => {
    if (activeTab !== 'listings' || profile !== undefined) return;
    const controller = new AbortController();
    void api<ProviderProfileRecord>('/providers/profile', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) handleProfileChange(result);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 404) {
          handleProfileChange(null);
        } else if (error instanceof ApiFailure && error.status === 401) {
          onExpired?.();
        }
      });
    return () => controller.abort();
  }, [activeTab, profile, handleProfileChange, onExpired]);

  const status = profile?.status ?? null;
  const hasProfile = Boolean(profile);
  const isApproved = status === 'APPROVED' || user?.role === 'PROVIDER';

  const step1State = hasProfile ? 'done' : 'current';
  const step2State = isApproved
    ? 'done'
    : status === 'PENDING' || status === 'REJECTED'
      ? 'current'
      : 'upcoming';
  const step3State = isApproved ? 'current' : hasProfile ? 'ready' : 'upcoming';

  function focusProfileFix() {
    setActiveTab('profile');
    setTimeout(() => {
      const firstInput = profileSectionRef.current?.querySelector<HTMLInputElement>('input');
      firstInput?.focus();
    }, 0);
  }

  return (
    <main
      className="planner-page provider-workspace"
      aria-label={pick('Provider Portal', 'Cổng đối tác')}
      lang={language}
    >
      <header className="planner-page-heading provider-workspace-header">
        <div>
          <h1>{pick('Provider Portal', 'Cổng đối tác')}</h1>
          <p>
            {pick(
              'Apply as a verified partner, track review decisions, and manage your restaurants or hotels on ViVu.',
              'Đăng ký đối tác xác minh, theo dõi kết quả duyệt và quản lý nhà hàng hoặc khách sạn của bạn trên ViVu.',
            )}
          </p>
        </div>
        <span className="planner-chip">
          {user?.role === 'PROVIDER'
            ? pick('Role: Provider', 'Vai trò: Đối tác')
            : user?.role === 'ADMIN'
              ? pick('Role: Admin', 'Vai trò: Quản trị viên')
              : pick('Role: Traveler', 'Vai trò: Du khách')}
        </span>
      </header>

      <ol
        className="provider-stepper"
        aria-label={pick('Provider onboarding steps', 'Các bước trở thành đối tác')}
      >
        <li className={`provider-step provider-step--${step1State}`}>
          <span className="provider-step-num">1</span>
          <div>
            <strong>{pick('Business Profile', 'Hồ sơ doanh nghiệp')}</strong>
            <small>
              {hasProfile
                ? pick('Saved', 'Đã lưu')
                : pick('Enter business & contact details', 'Nhập thông tin kinh doanh')}
            </small>
          </div>
        </li>
        <li className={`provider-step provider-step--${step2State}`}>
          <span className="provider-step-num">2</span>
          <div>
            <strong>{pick('Verification Status', 'Trạng thái xác minh')}</strong>
            <small>
              {status === 'APPROVED'
                ? pick('Approved — Provider role active', 'Đã duyệt — Đã cấp quyền Đối tác')
                : status === 'PENDING'
                  ? pick('Pending Admin review', 'Đang chờ quản trị viên duyệt')
                  : status === 'REJECTED'
                    ? pick('Needs changes — see feedback', 'Cần chỉnh sửa — xem phản hồi')
                    : pick('Submit profile for Admin review', 'Gửi hồ sơ để duyệt')}
            </small>
          </div>
        </li>
        <li className={`provider-step provider-step--${step3State}`}>
          <span className="provider-step-num">3</span>
          <div>
            <strong>{pick('Manage Service Listings', 'Quản lý danh sách dịch vụ')}</strong>
            <small>
              {isApproved
                ? pick('Publish restaurants & hotels to discovery', 'Đăng nhà hàng & khách sạn')
                : hasProfile
                  ? pick(
                      'Draft listings while awaiting approval',
                      'Soạn sẵn dịch vụ trong lúc chờ duyệt',
                    )
                  : pick('Available after saving your profile', 'Mở sau khi lưu hồ sơ')}
            </small>
          </div>
        </li>
      </ol>

      {status === 'PENDING' && (
        <div className="provider-banner provider-banner--pending" role="status">
          <strong>{pick('Application under review', 'Hồ sơ đang chờ xét duyệt')}</strong>
          <p>
            {pick(
              'An administrator is reviewing your business profile. You can draft service listings now; they can be approved for public discovery once your business profile is approved.',
              'Quản trị viên đang xem xét hồ sơ doanh nghiệp của bạn. Bạn có thể soạn sẵn danh sách dịch vụ; dịch vụ sẽ được duyệt công khai sau khi hồ sơ doanh nghiệp được chấp thuận.',
            )}
          </p>
        </div>
      )}

      {status === 'REJECTED' && (
        <div className="provider-banner provider-banner--rejected" role="alert">
          <div>
            <strong>{pick('Application needs updates', 'Hồ sơ cần chỉnh sửa')}</strong>
            {profile?.lastDecisionReason && <p>{profile.lastDecisionReason}</p>}
          </div>
          <button type="button" className="planner-primary" onClick={focusProfileFix}>
            {pick('Fix & Resubmit', 'Sửa & gửi lại')}
          </button>
        </div>
      )}

      {status === 'APPROVED' && (
        <div className="provider-banner provider-banner--approved" role="status">
          <strong>{pick('Verified Provider', 'Đối tác đã xác minh')}</strong>
          <p>
            {pick(
              'Your business profile is approved. Submit restaurants or hotels with VND pricing to publish them on ViVu discovery.',
              'Hồ sơ doanh nghiệp của bạn đã được duyệt. Gửi nhà hàng hoặc khách sạn kèm giá VND để hiển thị trên khám phá ViVu.',
            )}
          </p>
        </div>
      )}

      <div
        className="provider-workspace-tabs"
        role="tablist"
        aria-label={pick('Provider Portal sections', 'Mục trong Cổng đối tác')}
      >
        <button
          type="button"
          role="tab"
          className="provider-workspace-tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => setActiveTab('profile')}
        >
          {pick('Business Profile & Verification', 'Hồ sơ & Xác minh')}
        </button>
        <button
          type="button"
          role="tab"
          className="provider-workspace-tab"
          aria-selected={activeTab === 'listings'}
          onClick={() => setActiveTab('listings')}
        >
          {pick('Service Listings', 'Danh sách dịch vụ')}
        </button>
      </div>

      <div
        ref={profileSectionRef}
        className="provider-tabpanel"
        role="tabpanel"
        hidden={activeTab !== 'profile'}
      >
        {activeTab === 'profile' && (
          <ProviderProfileForm
            key={user?.id ?? 'provider-profile'}
            onExpired={onExpired}
            onProfileChange={handleProfileChange}
          />
        )}
      </div>

      <div className="provider-tabpanel" role="tabpanel" hidden={activeTab !== 'listings'}>
        {activeTab === 'listings' && (
          <ProviderServicesPanel
            key={user?.id ?? 'provider-services'}
            onExpired={onExpired}
            onOpenProfile={() => setActiveTab('profile')}
          />
        )}
      </div>
    </main>
  );
}
