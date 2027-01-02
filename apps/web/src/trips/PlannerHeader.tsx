import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { User } from '../api';
import type { PlannerTrip } from './types';
import logo from '../assets/planner/logo.svg';
import calendar from '../assets/planner/calendar.svg';
import globe from '../assets/planner/globe.svg';
import chevron from '../assets/planner/chevron.svg';
import { tripDuration } from './presentation';
import type { TravelerPage } from './navigation';

export function PlannerHeader({
  user,
  trip,
  onPlanner,
  onGroup,
  onLogout,
  signingOut = false,
  onNavigate,
  activePage = 'trips',
}: {
  user?: User;
  trip?: PlannerTrip;
  onPlanner: () => void;
  onOpen: (trip: PlannerTrip) => void;
  onGroup?: (trip: PlannerTrip) => void;
  onLogout?: () => void;
  signingOut?: boolean;
  onNavigate?: (page: TravelerPage) => void;
  activePage?: TravelerPage;
}) {
  const { language, toggleLanguage } = useI18n();
  const languageAction = language === 'en' ? 'Switch to Tiếng Việt' : 'Switch to English';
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
  return (
    <header className="planner-header">
      <div className="planner-header-left">
        <button className="planner-brand" onClick={() => navigate('home')}>
          <img src={logo} alt="" />
          <span>ViVu</span>
        </button>
        <span className="planner-header-divider" />
        <button
          className="planner-active-trip"
          onClick={() => (trip && onGroup ? onGroup(trip) : onPlanner())}
        >
          <img src={calendar} alt="" />
          <span>{trip ? `${trip.title} · ${tripDuration(trip)} Days` : 'Your travel plans'}</span>
        </button>
      </div>
      <nav className="planner-nav" aria-label="Main navigation">
        <button
          aria-current={activePage === 'explore' ? 'page' : undefined}
          onClick={() => navigate('explore')}
        >
          Explore
        </button>
        <button
          aria-current={
            activePage === 'destinations' || activePage === 'place' ? 'page' : undefined
          }
          onClick={() => navigate('destinations')}
        >
          Destinations
        </button>
        <button aria-current={activePage === 'trips' ? 'page' : undefined} onClick={onPlanner}>
          Travel Planner
        </button>
        {user?.role === 'PROVIDER' && (
          <button
            aria-current={activePage === 'provider' ? 'page' : undefined}
            onClick={() => navigate('provider')}
          >
            Provider Portal
          </button>
        )}
        {user?.role === 'ADMIN' && (
          <button
            aria-current={activePage === 'admin' ? 'page' : undefined}
            onClick={() => navigate('admin')}
          >
            Management
          </button>
        )}
      </nav>
      <div className="planner-user-controls">
        <button
          type="button"
          className="planner-language"
          aria-label={languageAction}
          title={languageAction}
          onClick={toggleLanguage}
        >
          <img src={globe} alt="" />
        </button>
        <div className="planner-user-menu" ref={menu}>
          <div className="planner-user-button">
            <button
              className="planner-profile-link"
              aria-label="Profile & settings"
              onClick={() => navigate('profile')}
            >
              <span className="planner-avatar">{initials}</span>
              <span className="planner-user-name">{user?.displayName ?? 'Traveler'}</span>
            </button>
            <button
              className="planner-menu-toggle"
              aria-label="Account menu"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <img src={chevron} alt="" />
            </button>
          </div>
          {open && (
            <div className="planner-user-dropdown">
              <span>{user?.email ?? 'Your account'}</span>
              <button onClick={() => navigate('profile')}>Profile &amp; settings</button>
              {user?.role === 'PROVIDER' ? (
                <button onClick={() => navigate('provider')}>Provider Portal</button>
              ) : user?.role === 'ADMIN' ? (
                <button onClick={() => navigate('admin')}>Admin Management</button>
              ) : (
                <button onClick={() => navigate('provider')}>Become a Provider</button>
              )}
              <button onClick={onLogout} disabled={signingOut || !onLogout}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
