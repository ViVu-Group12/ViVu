import { useState } from 'react';
import type { ReactNode } from 'react';
import './trip-assistant.css';
import compass from '../assets/explore/assistant-compass.svg';
import launcherCompass from '../assets/explore/launcher-compass.svg';
import minimize from '../assets/explore/minimize.svg';
import close from '../assets/explore/close.svg';

export function TripAssistant({
  initiallyOpen = false,
  open: controlledOpen,
  onOpenChange,
  context = 'Your travel companion',
  children,
}: {
  initiallyOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  context?: string;
  children?: ReactNode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(initiallyOpen);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  return (
    <>
      <aside className="trip-assistant" aria-label="Trip Assistant" hidden={!open}>
        <header>
          <span className="assistant-icon">
            <img src={compass} alt="" />
          </span>
          <div>
            <strong>Trip Assistant</strong>
            <small>{context}</small>
          </div>
          <button type="button" aria-label="Minimize Trip Assistant" onClick={() => setOpen(false)}>
            <img src={minimize} alt="" />
          </button>
          <button type="button" aria-label="Close Trip Assistant" onClick={() => setOpen(false)}>
            <img src={close} alt="" />
          </button>
        </header>
        <div className="assistant-conversation">
          {children ?? (
            <p className="assistant-message">
              Ask a travel question or search for places to explore and add to your trip.
            </p>
          )}
        </div>
      </aside>
      {!open && (
        <button
          type="button"
          className="trip-assistant-launcher"
          aria-label="Open Trip Assistant"
          onClick={() => setOpen(true)}
        >
          <span className="assistant-launcher-icon">
            <img src={launcherCompass} alt="" />
          </span>
          <span>
            <strong>Trip Assistant</strong>
            <small>{context}</small>
          </span>
          <i aria-hidden="true" />
        </button>
      )}
    </>
  );
}
