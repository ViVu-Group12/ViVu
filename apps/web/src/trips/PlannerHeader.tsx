import { useEffect, useRef, useState } from 'react';
import type { User } from '../api';
import type { PlannerTrip } from './types';
import logo from '../assets/planner/logo.svg';
import calendar from '../assets/planner/calendar.svg';
import globe from '../assets/planner/globe.svg';
import chevron from '../assets/planner/chevron.svg';
import { tripDuration } from './presentation';
import { useFeatureNotice } from './futureFeature';
import type { TravelerPage } from './navigation';
import { resolveWorkspaceAccess } from '../sprint3/api';
import { useI18n } from '../i18n/useI18n';
import { navTranslations, t } from '../i18n/sprint3Translations';

export function PlannerHeader({
  user,
  trip,
  onPlanner,
  onLogout,
  signingOut = false,
  onNavigate,
  activePage = 'trips',
}: {
  user?: User;
  trip?: PlannerTrip;
  onPlanner: () => void;
  onOpen: (trip: PlannerTrip) => void;
  onLogout?: () => void;
  signingOut?: boolean;
  onNavigate?: (page: TravelerPage) => void;
  activePage?: TravelerPage;
}) {
  const showFeature = useFeatureNotice();
  const { language, toggleLanguage } = useI18n();
  const navigate = (page: TravelerPage) => {
    setOpen(false);
    if (page === 'trips') onPlanner();
    else onNavigate?.(page);
  };
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  const initials = (user?.displayName ?? 'Traveler')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  const access = user
    ? resolveWorkspaceAccess(user)
    : { trips: true, reviews: true, provider: true, admin: false };
  return (
    <header className="planner-header">
      <div className="planner-header-left">
        <button className="planner-brand" onClick={() => navigate('home')}>
          <img src={logo} alt="" />
          <span>ViVu</span>
        </button>
        <span className="planner-header-divider" />
        <button className="planner-active-trip" onClick={() => showFeature('group')}>
          <img src={calendar} alt="" />
          <span>
            {trip
              ? `${trip.title} · ${tripDuration(trip)} ${t(language, navTranslations.daysSuffix)}`
              : t(language, navTranslations.yourTravelPlans)}
          </span>
        </button>
      </div>
      <nav className="planner-nav" aria-label={t(language, navTranslations.mainNav)}>
        <button
          aria-current={activePage === 'explore' ? 'page' : undefined}
          onClick={() => navigate('explore')}
        >
          {t(language, navTranslations.explore)}
        </button>
        <button
          aria-current={
            activePage === 'destinations' || activePage === 'place' ? 'page' : undefined
          }
          onClick={() => navigate('destinations')}
        >
          {t(language, navTranslations.destinations)}
        </button>
        <button aria-current={activePage === 'trips' ? 'page' : undefined} onClick={onPlanner}>
          {t(language, navTranslations.travelPlanner)}
        </button>
        {access.admin && (
          <button
            aria-current={activePage === 'admin' ? 'page' : undefined}
            onClick={() => navigate('admin')}
          >
            {t(language, navTranslations.management)}
          </button>
        )}
      </nav>
      <div className="planner-user-controls">
        <button
          type="button"
          className="planner-language"
          aria-label={t(language, navTranslations.languageLabel)}
          title={t(language, navTranslations.switchLanguageTitle)}
          onClick={toggleLanguage}
        >
          <img src={globe} alt="" />
          <span style={{ fontSize: '0.72rem', fontWeight: 700, marginLeft: '4px' }}>
            {language.toUpperCase()}
          </span>
        </button>
        <div className="planner-user-menu" ref={menu}>
          <div className="planner-user-button">
            <button
              className="planner-profile-link"
              aria-label={t(language, navTranslations.profileSettings)}
              onClick={() => navigate('profile')}
            >
              <span className="planner-avatar">{initials}</span>
              <span className="planner-user-name">{user?.displayName ?? 'Traveler'}</span>
            </button>
            <button
              className="planner-menu-toggle"
              aria-label={t(language, navTranslations.accountMenu)}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <img src={chevron} alt="" />
            </button>
          </div>
          {open && (
            <div className="planner-user-dropdown">
              <span>{user?.email ?? t(language, navTranslations.yourAccount)}</span>
              <button onClick={() => navigate('profile')}>
                {t(language, navTranslations.profileSettings)}
              </button>
              <button onClick={onLogout} disabled={signingOut || !onLogout}>
                {signingOut
                  ? t(language, navTranslations.signingOut)
                  : t(language, navTranslations.signOut)}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
