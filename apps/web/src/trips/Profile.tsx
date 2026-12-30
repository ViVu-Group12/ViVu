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
  const { language, setLanguage } = useI18n();
  const providerLanguage = language === 'vi' ? 'Tiếng Việt' : 'English';
  const [showListings, setShowListings] = useState(false);
  const initials = (user?.displayName ?? 'Traveler')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  return (
    <main className="planner-page profile-page">
      <div className="planner-page-heading">
        <div>
          <h1>Account &amp; Travel Preferences</h1>
          <p>Manage your account and choose the interface language for this browser.</p>
        </div>
        <button className="profile-signout" onClick={onLogout} disabled={signingOut}>
          {signingOut ? 'Signing out…' : 'Sign Out'}
        </button>
      </div>
      <div className="profile-grid">
        <aside className="planner-surface profile-card">
          <span className="profile-avatar">{initials}</span>
          <h2>{user?.displayName ?? 'Traveler'}</h2>
          <p>{user?.email}</p>
          <span className="planner-chip">
            {user?.role === 'ADMIN' ? 'Admin' : user?.role === 'PROVIDER' ? 'Provider' : 'Traveler'}
          </span>
          <div className="profile-counts">
            <div>
              <strong>{tripCount}</strong>
              <small>Trips</small>
            </div>
            <div>
              <strong>—</strong>
              <small>Reviews</small>
            </div>
            <div>
              <strong>—</strong>
              <small>Saved</small>
            </div>
          </div>
          <button className="planner-primary" onClick={onTrips}>
            View My Trips ({tripCount})
          </button>
        </aside>
        <section className="planner-surface profile-preferences">
          <h2>Personal Information</h2>
          {onEditName && (
            <button className="profile-signout" disabled={signingOut} onClick={onEditName}>
              Edit display name
            </button>
          )}
          <div className="profile-fields">
            <label>
              Full name
              <input value={user?.displayName ?? ''} readOnly />
            </label>
            <label>
              Email address
              <input value={user?.email ?? ''} readOnly />
            </label>
          </div>
          <h3>Regional &amp; Budget Settings</h3>
          <div className="profile-settings-row">
            <fieldset>
              <legend>Default Currency</legend>
              <div>
                <strong className="profile-currency">VND (₫)</strong>
              </div>
            </fieldset>
            <fieldset>
              <legend>Interface Language</legend>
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
              {showListings ? 'Hide Service Listings' : 'Manage Service Listings'}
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
