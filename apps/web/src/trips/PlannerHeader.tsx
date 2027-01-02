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
  const { language, toggleLanguage, pick } = useI18n();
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
          <span>
            {trip
              ? `${trip.title} · ${tripDuration(trip)} ${pick('Days', 'Ngày')}`
              : pick('Your travel plans', 'Kế hoạch du lịch')}
          </span>
        </button>
      </div>
      <nav className="planner-nav" aria-label={pick('Main navigation', 'Điều hướng chính')}>
        <button
          aria-current={activePage === 'explore' ? 'page' : undefined}
          onClick={() => navigate('explore')}
        >
          {pick('Explore', 'Khám phá')}
        </button>
        <button
          aria-current={
            activePage === 'destinations' || activePage === 'place' ? 'page' : undefined
          }
          onClick={() => navigate('destinations')}
        >
          {pick('Destinations', 'Điểm đến')}
        </button>
        <button aria-current={activePage === 'trips' ? 'page' : undefined} onClick={onPlanner}>
          {pick('Travel Planner', 'Lập kế hoạch')}
        </button>
        {user?.role === 'PROVIDER' && (
          <button
            aria-current={activePage === 'provider' ? 'page' : undefined}
            onClick={() => navigate('provider')}
          >
            {pick('Provider Portal', 'Cổng đối tác')}
          </button>
        )}
        {user?.role === 'ADMIN' && (
          <button
            aria-current={activePage === 'admin' ? 'page' : undefined}
            onClick={() => navigate('admin')}
          >
            {pick('Management', 'Quản trị')}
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
              aria-label={pick('Profile & settings', 'Hồ sơ & cài đặt')}
              onClick={() => navigate('profile')}
            >
              <span className="planner-avatar">{initials}</span>
              <span className="planner-user-name">
                {user?.displayName ?? pick('Traveler', 'Du khách')}
              </span>
            </button>
            <button
              className="planner-menu-toggle"
              aria-label={pick('Account menu', 'Menu tài khoản')}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <img src={chevron} alt="" />
            </button>
          </div>
          {open && (
            <div className="planner-user-dropdown">
              <span>{user?.email ?? pick('Your account', 'Tài khoản của bạn')}</span>
              <button onClick={() => navigate('profile')}>
                {pick('Profile & settings', 'Hồ sơ & cài đặt')}
              </button>
              {user?.role === 'PROVIDER' ? (
                <button onClick={() => navigate('provider')}>
                  {pick('Provider Portal', 'Cổng đối tác')}
                </button>
              ) : user?.role === 'ADMIN' ? (
                <button onClick={() => navigate('admin')}>
                  {pick('Admin Management', 'Quản trị hệ thống')}
                </button>
              ) : (
                <button onClick={() => navigate('provider')}>
                  {pick('Become a Provider', 'Trở thành đối tác')}
                </button>
              )}
              <button onClick={onLogout} disabled={signingOut || !onLogout}>
                {signingOut
                  ? pick('Signing out…', 'Đang đăng xuất…')
                  : pick('Sign out', 'Đăng xuất')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
