import { useState } from 'react';
import type { User } from '../api';
import { useFeatureNotice } from './futureFeature';
import { useI18n } from '../i18n/useI18n';
import { tx } from '../i18n/sprint3Translations';
import { ProviderWorkspace } from '../sprint3/provider/ProviderWorkspace';
import type { ProviderProfile } from '../sprint3/types';
import { fixtureProviderProfile } from '../sprint3/fixtures';

export function Profile({
  user,
  tripCount,
  onTrips,
  onLogout,
  signingOut,
  onEditName,
  useLiveApi = false,
  simulateConflict = false,
  providerProfile,
  onProviderSubmitted,
  onExpired,
}: {
  user?: User;
  tripCount: number;
  onTrips: () => void;
  onLogout?: () => void;
  signingOut?: boolean;
  onEditName?: () => void;
  useLiveApi?: boolean;
  simulateConflict?: boolean;
  providerProfile?: ProviderProfile | null;
  onProviderSubmitted?: (profile: ProviderProfile) => void;
  onExpired?: () => void;
}) {
  const showFeature = useFeatureNotice();
  const { language, setLanguage } = useI18n();
  const [currency, setCurrency] = useState('VND (₫)');
  const initials = (user?.displayName ?? 'Traveler')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  const resolvedProfile =
    providerProfile !== undefined ? providerProfile : useLiveApi ? null : fixtureProviderProfile;
  return (
    <main className="planner-page profile-page">
      <div className="planner-page-heading">
        <div>
          <h1>{tx(language, 'Account & Travel Preferences', 'Tài khoản & Tùy chọn du lịch')}</h1>
          <p>
            {tx(
              language,
              'Customize your currency, language, notifications and business submission details.',
              'Tùy chỉnh tiền tệ, ngôn ngữ, thông báo và hồ sơ doanh nghiệp gửi duyệt.',
            )}
          </p>
        </div>
        <button className="profile-signout" onClick={onLogout} disabled={signingOut}>
          {signingOut
            ? tx(language, 'Signing out…', 'Đang đăng xuất…')
            : tx(language, 'Sign Out', 'Đăng xuất')}
        </button>
      </div>
      <div className="profile-grid">
        <aside className="planner-surface profile-card">
          <span className="profile-avatar">{initials}</span>
          <h2>{user?.displayName ?? 'Traveler'}</h2>
          <p>{user?.email}</p>
          <span className="planner-chip">
            {user?.role === 'ADMIN' ? 'Admin' : tx(language, 'Traveler', 'Khách du lịch')}
          </span>
          <div className="profile-counts">
            <div>
              <strong>{tripCount}</strong>
              <small>{tx(language, 'Trips', 'Chuyến đi')}</small>
            </div>
            <div>
              <strong>—</strong>
              <small>{tx(language, 'Reviews', 'Đánh giá')}</small>
            </div>
            <div>
              <strong>—</strong>
              <small>{tx(language, 'Saved', 'Đã lưu')}</small>
            </div>
          </div>
          <button className="planner-primary" onClick={onTrips}>
            {tx(language, `View My Trips (${tripCount})`, `Xem chuyến đi của tôi (${tripCount})`)}
          </button>
        </aside>
        <section className="planner-surface profile-preferences">
          <p className="planner-feature-note">
            {tx(
              language,
              'Saving preferences and notifications is being worked on for Sprint 3.',
              'Tính năng lưu tùy chọn và thông báo đang được hoàn thiện trong Sprint 3.',
            )}
          </p>
          <h2>{tx(language, 'Personal Information', 'Thông tin cá nhân')}</h2>
          {onEditName && (
            <button className="profile-signout" disabled={signingOut} onClick={onEditName}>
              {tx(language, 'Edit display name', 'Đổi tên hiển thị')}
            </button>
          )}
          <div className="profile-fields">
            <label>
              {tx(language, 'Full name', 'Họ và tên')}
              <input value={user?.displayName ?? ''} readOnly />
            </label>
            <label>
              {tx(language, 'Email address', 'Địa chỉ email')}
              <input value={user?.email ?? ''} readOnly />
            </label>
            <label>
              {tx(language, 'Home city', 'Thành phố')}
              <input placeholder={tx(language, 'Add your home city', 'Thêm thành phố của bạn')} />
            </label>
          </div>
          <h3>{tx(language, 'Regional & Budget Settings', 'Cài đặt khu vực & ngân sách')}</h3>
          <div className="profile-settings-row">
            <fieldset>
              <legend>{tx(language, 'Default Currency', 'Tiền tệ mặc định')}</legend>
              <div>
                {['VND (₫)', 'USD ($)'].map((value) => (
                  <button
                    key={value}
                    aria-pressed={currency === value}
                    onClick={() => {
                      setCurrency(value);
                      showFeature('preferences');
                    }}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>{tx(language, 'Interface Language', 'Ngôn ngữ giao diện')}</legend>
              <div>
                {(
                  [
                    ['en', 'English'],
                    ['vi', 'Tiếng Việt'],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={language === code}
                    onClick={() => setLanguage(code)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <h3>{tx(language, 'Trip & Group Notifications', 'Thông báo chuyến đi & nhóm')}</h3>
          {[
            [
              tx(language, 'Group Expense Updates', 'Cập nhật chi tiêu nhóm'),
              tx(
                language,
                'Notify when a member adds a VND expense or marks a settlement.',
                'Thông báo khi thành viên thêm khoản chi VND hoặc đánh dấu đã thanh toán.',
              ),
            ],
            [
              tx(language, 'Itinerary Schedule Reminders', 'Nhắc lịch trình'),
              tx(
                language,
                'Send day-of alerts 30 minutes before each scheduled stop.',
                'Gửi nhắc nhở trước 30 phút cho mỗi điểm dừng trong ngày.',
              ),
            ],
            [
              tx(language, 'Seasonal Destination Spotlights', 'Gợi ý điểm đến theo mùa'),
              tx(
                language,
                'Occasional travel guides and partner offers across Vietnam.',
                'Cẩm nang du lịch và gợi ý địa điểm nổi bật khắp Việt Nam.',
              ),
            ],
          ].map(([title, description], i) => (
            <div className="profile-notification" key={title}>
              <div>
                <strong>{title}</strong>
                <small>{description}</small>
              </div>
              <button
                role="switch"
                aria-checked={i < 2}
                aria-label={title}
                onClick={() => showFeature('preferences')}
              >
                <span />
              </button>
            </div>
          ))}
          <div className="profile-save">
            <button className="planner-primary" onClick={() => showFeature('preferences')}>
              {tx(language, 'Save Preferences', 'Lưu tùy chọn')}
            </button>
          </div>
        </section>
      </div>
      <ProviderWorkspace
        embeddedInProfile
        ownerUserId={user?.id}
        useLiveApi={useLiveApi}
        simulateConflict={simulateConflict}
        initialProfile={resolvedProfile}
        onProfileSubmitted={onProviderSubmitted}
        onExpired={onExpired}
      />
    </main>
  );
}
