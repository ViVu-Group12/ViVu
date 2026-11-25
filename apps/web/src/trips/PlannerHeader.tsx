import { useEffect, useRef, useState } from 'react';
import type { User } from '../api';
import type { PlannerTrip } from './types';
import logo from '../assets/planner/logo.svg';
import calendar from '../assets/planner/calendar.svg';
import globe from '../assets/planner/globe.svg';
import chevron from '../assets/planner/chevron.svg';
import { tripDuration } from './presentation';

export function PlannerHeader({
  user,
  trip,
  onPlanner,
  onOpen,
  onLogout,
  signingOut = false,
}: {
  user?: User;
  trip?: PlannerTrip;
  onPlanner: () => void;
  onOpen: (trip: PlannerTrip) => void;
  onLogout?: () => void;
  signingOut?: boolean;
}) {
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
        <button className="planner-brand" onClick={onPlanner}>
          <img src={logo} alt="" />
          <span>ViVu</span>
        </button>
        <span className="planner-header-divider" />
        <button className="planner-active-trip" onClick={() => (trip ? onOpen(trip) : onPlanner())}>
          <img src={calendar} alt="" />
          <span>{trip ? `${trip.title} · ${tripDuration(trip)} Days` : 'Your travel plans'}</span>
        </button>
      </div>
      <nav className="planner-nav" aria-label="Main navigation">
        <button disabled title="Discovery is not available yet">
          Explore
        </button>
        <button disabled title="Destinations are not available yet">
          Destinations
        </button>
        <button aria-current="page" onClick={onPlanner}>
          Travel Planner
        </button>
      </nav>
      <div className="planner-user-controls">
        <button className="planner-language" aria-label="Language: English" title="English">
          <img src={globe} alt="" />
        </button>
        <div className="planner-user-menu" ref={menu}>
          <button
            className="planner-user-button"
            aria-label="Account menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <span className="planner-avatar">{initials}</span>
            <span className="planner-user-name">{user?.displayName ?? 'Traveler'}</span>
            <img src={chevron} alt="" />
          </button>
          {open && (
            <div className="planner-user-dropdown">
              <span>{user?.email ?? 'Your account'}</span>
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
