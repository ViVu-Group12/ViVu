import { useState } from 'react';
import { ProviderProfileForm } from '../providers/ProviderProfileForm';
import type { User } from '../api';
import { useFeatureNotice } from './futureFeature';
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
  const showFeature = useFeatureNotice();
  const [currency, setCurrency] = useState('VND (₫)'),
    [language, setLanguage] = useState<'English' | 'Tiếng Việt'>('English'),
    [showListings, setShowListings] = useState(false);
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
          <p>Customize your currency, language, notifications and Trip Assistant preferences.</p>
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
          <p className="planner-feature-note">
            Saving preferences and notifications is being worked on for Sprint 3.
          </p>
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
            <label>
              Home city
              <input placeholder="Add your home city" />
            </label>
          </div>
          <h3>Regional &amp; Budget Settings</h3>
          <div className="profile-settings-row">
            <fieldset>
              <legend>Default Currency</legend>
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
              <legend>Business Profile Language</legend>
              <div>
                {(['English', 'Tiếng Việt'] as const).map((value) => (
                  <button
                    key={value}
                    aria-pressed={language === value}
                    onClick={() => setLanguage(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <h3>Trip &amp; Group Notifications</h3>
          {[
            [
              'Group Expense Updates',
              'Notify when a member adds a VND expense or marks a settlement.',
            ],
            [
              'Itinerary Schedule Reminders',
              'Send day-of alerts 30 minutes before each scheduled stop.',
            ],
            [
              'Seasonal Destination Spotlights',
              'Occasional travel guides and partner offers across Vietnam.',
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
              Save Preferences
            </button>
            <button type="button" onClick={() => setShowListings((prev) => !prev)}>
              {showListings ? 'Hide Service Listings' : 'Manage Service Listings'}
            </button>
          </div>
          {showListings && (
            <ProviderServicesPanel key={user?.id} language={language} onExpired={onExpired} />
          )}
        </section>
      </div>
      {user && <ProviderProfileForm key={user.id} language={language} onExpired={onExpired} />}
    </main>
  );
}
