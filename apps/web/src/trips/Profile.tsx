import { useState } from 'react';
import { ProviderProfileForm } from '../providers/ProviderProfileForm';
import type { User } from '../api';
import { useI18n } from '../i18n/useI18n';
import { ProviderServicesPanel } from '../providers/ProviderServicesPanel';
export function Profile({
  user,
  tripCount,
  onTrips,
  onLogout,
  signingOut,
  onEditName,
  onExpired,
}: {
  user?: User;
  tripCount: number;
  onTrips: () => void;
  onLogout?: () => void;
  signingOut?: boolean;
  onEditName?: () => void;
  onExpired?: () => void;
}) {
  const { language, setLanguage, pick } = useI18n();
  const providerLanguage = language === 'vi' ? 'Tiếng Việt' : 'English';
  const [showListings, setShowListings] = useState(false);
  const initials = (user?.displayName ?? 'Traveler')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  return (
    <main className="planner-page profile-page" lang={language}>
      <div className="planner-page-heading">
        <div>
          <h1>{pick('Account & Travel Preferences', 'Tài khoản & Tùy chọn du lịch')}</h1>
          <p>
            {pick(
              'Manage your account and choose the interface language for this browser.',
              'Quản lý tài khoản và chọn ngôn ngữ giao diện cho trình duyệt này.',
            )}
          </p>
        </div>
        <button className="profile-signout" onClick={onLogout} disabled={signingOut}>
          {signingOut ? pick('Signing out…', 'Đang đăng xuất…') : pick('Sign Out', 'Đăng xuất')}
        </button>
      </div>
      <div className="profile-grid">
        <aside className="planner-surface profile-card">
          <span className="profile-avatar">{initials}</span>
          <h2>{user?.displayName ?? pick('Traveler', 'Du khách')}</h2>
          <p>{user?.email}</p>
          <span className="planner-chip">
            {user?.role === 'ADMIN'
              ? pick('Admin', 'Quản trị viên')
              : user?.role === 'PROVIDER'
                ? pick('Provider', 'Đối tác')
                : pick('Traveler', 'Du khách')}
          </span>
          <div className="profile-counts">
            <div>
              <strong>{tripCount}</strong>
              <small>{pick('Trips', 'Chuyến đi')}</small>
            </div>
            <div>
              <strong>—</strong>
              <small>{pick('Reviews', 'Đánh giá')}</small>
            </div>
            <div>
              <strong>—</strong>
              <small>{pick('Saved', 'Đã lưu')}</small>
            </div>
          </div>
          <button className="planner-primary" onClick={onTrips}>
            {pick(`View My Trips (${tripCount})`, `Xem chuyến đi của tôi (${tripCount})`)}
          </button>
        </aside>
        <section className="planner-surface profile-preferences">
          <h2>{pick('Personal Information', 'Thông tin cá nhân')}</h2>
          {onEditName && (
            <button className="profile-signout" disabled={signingOut} onClick={onEditName}>
              {pick('Edit display name', 'Đổi tên hiển thị')}
            </button>
          )}
          <div className="profile-fields">
            <label>
              {pick('Full name', 'Họ và tên')}
              <input value={user?.displayName ?? ''} readOnly />
            </label>
            <label>
              {pick('Email address', 'Địa chỉ email')}
              <input value={user?.email ?? ''} readOnly />
            </label>
          </div>
          <h3>{pick('Regional & Budget Settings', 'Cài đặt khu vực & Ngân sách')}</h3>
          <div className="profile-settings-row">
            <fieldset>
              <legend>{pick('Default Currency', 'Tiền tệ mặc định')}</legend>
              <div>
                <strong className="profile-currency">VND (₫)</strong>
              </div>
            </fieldset>
            <fieldset>
              <legend>{pick('Interface Language', 'Ngôn ngữ giao diện')}</legend>
              <div>
                {(['en', 'vi'] as const).map((value) => (
                  <button
                    type="button"
                    key={value}
                    lang={value}
                    aria-pressed={language === value}
                    onClick={() => setLanguage(value)}
                  >
                    {value === 'vi' ? 'Tiếng Việt' : 'English'}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="profile-save">
            <button
              type="button"
              className="planner-primary"
              onClick={() => setShowListings((prev) => !prev)}
            >
              {showListings
                ? pick('Hide Service Listings', 'Ẩn danh sách dịch vụ')
                : pick('Manage Service Listings', 'Quản lý danh sách dịch vụ')}
            </button>
          </div>
          {showListings && (
            <ProviderServicesPanel
              key={user?.id}
              language={providerLanguage}
              onExpired={onExpired}
            />
          )}
        </section>
      </div>
      {user && (
        <ProviderProfileForm key={user.id} language={providerLanguage} onExpired={onExpired} />
      )}
    </main>
  );
}
