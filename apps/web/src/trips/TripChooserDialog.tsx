import { useCallback, useEffect, useRef } from 'react';
import type { PlannerTrip } from './types';
import { tripDates } from './presentation';

export type TripChooserDialogProps = {
  trips: PlannerTrip[];
  title?: string;
  description?: string;
  onSelect: (trip: PlannerTrip) => void;
  onPlanNew: () => void;
  onCancel: () => void;
};

export function TripChooserDialog({
  trips,
  title = 'Choose a trip',
  description = 'Select which trip to open.',
  onSelect,
  onPlanNew,
  onCancel,
}: TripChooserDialogProps) {
  const trigger = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  const cancel = useCallback(() => {
    onCancelRef.current();
    trigger.current?.focus();
  }, []);

  useEffect(() => {
    if (
      !trigger.current &&
      document.activeElement instanceof HTMLElement &&
      !panel.current?.contains(document.activeElement)
    ) {
      trigger.current = document.activeElement;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!panel.current?.contains(document.activeElement)) {
      const firstOption = panel.current?.querySelector<HTMLButtonElement>('.trip-chooser-option');
      (firstOption ?? panel.current?.querySelector<HTMLButtonElement>('button'))?.focus();
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
        return;
      }
      if (event.key === 'Tab') {
        const buttons = panel.current?.querySelectorAll<HTMLButtonElement>('button');
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!panel.current?.contains(document.activeElement)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [cancel]);

  return (
    <div
      className="feature-backdrop trip-chooser-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) cancel();
      }}
    >
      <div
        ref={panel}
        className="feature-dialog trip-chooser-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trip-chooser-title"
        aria-describedby="trip-chooser-description"
      >
        <button
          type="button"
          className="feature-close"
          onClick={cancel}
          aria-label="Close trip chooser"
        >
          ×
        </button>
        <h2 id="trip-chooser-title">{title}</h2>
        <p id="trip-chooser-description">{description}</p>
        <ul className="trip-chooser-list">
          {trips.map((trip) => (
            <li key={trip.id}>
              <button type="button" className="trip-chooser-option" onClick={() => onSelect(trip)}>
                <strong>{trip.title}</strong>
                <span>
                  {trip.destination} · {tripDates(trip)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="trip-chooser-actions">
          <button type="button" className="planner-primary" onClick={onPlanNew}>
            + Plan New Trip
          </button>
          <button type="button" className="planner-secondary" onClick={cancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
