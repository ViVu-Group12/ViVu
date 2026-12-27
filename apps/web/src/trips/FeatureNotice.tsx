import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { FeatureContext } from './futureFeature';
import type { FutureFeature } from './futureFeature';
const features: Record<FutureFeature, { title: string; sprint: number; detail: string }> = {
  group: {
    title: 'Group & expenses',
    sprint: 3,
    detail: 'Shared groups, member permissions and group budgets will be available here.',
  },
  invite: {
    title: 'Inviting members',
    sprint: 3,
    detail: 'You’ll be able to invite friends by email or copy a group join link.',
  },
  import: {
    title: 'Importing plans',
    sprint: 3,
    detail: 'You’ll be able to copy a saved itinerary into a travel group.',
  },
  expenses: {
    title: 'Shared expenses',
    sprint: 3,
    detail: 'You’ll be able to track VND expenses and split costs with your group.',
  },
  reviews: {
    title: 'Reviews & reports',
    sprint: 3,
    detail: 'You’ll be able to write reviews, view ratings and report an issue.',
  },
  saved: {
    title: 'Saved places',
    sprint: 3,
    detail: 'Your saved places will stay available across your trips.',
  },
  preferences: {
    title: 'Travel preferences',
    sprint: 3,
    detail: 'You’ll be able to save your profile, notification and travel preferences.',
  },
  language: {
    title: 'Language settings',
    sprint: 3,
    detail: 'Additional interface languages will be available here.',
  },
  assistant: {
    title: 'Trip Assistant',
    sprint: 2,
    detail:
      'Discovery and selected-activity planning assistance are being prepared. You can already plan activities manually.',
  },
  contact: {
    title: 'Verified venue contact',
    sprint: 2,
    detail:
      'Website and phone actions will be available when source-backed venue details are connected.',
  },
  ordering: {
    title: 'Selected activity ordering',
    sprint: 2,
    detail: 'You’ll be able to preview a suggested order for activities you explicitly select.',
  },
};
export function FeatureProvider({ children }: { children: ReactNode }) {
  const [feature, setFeature] = useState<FutureFeature | null>(null);
  const trigger = useRef<HTMLElement | null>(null),
    panel = useRef<HTMLDivElement>(null);
  const show = useCallback((next: FutureFeature) => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setFeature(next);
  }, []);
  const close = useCallback(() => {
    setFeature(null);
    trigger.current?.focus();
  }, []);
  useEffect(() => {
    if (!feature) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
      if (event.key === 'Tab') {
        const buttons = panel.current?.querySelectorAll<HTMLButtonElement>('button');
        if (!buttons?.length) return;
        const first = buttons[0],
          last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = previousOverflow;
    };
  }, [feature, close]);
  const item = feature ? features[feature] : null;
  return (
    <FeatureContext.Provider value={show}>
      {children}
      {item && (
        <div
          className="feature-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div
            ref={panel}
            className="feature-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="feature-title"
            aria-describedby="feature-description"
          >
            <button className="feature-close" onClick={close} aria-label="Close feature message">
              ×
            </button>
            <span className="planner-chip">Planned for Sprint {item.sprint}</span>
            <h2 id="feature-title">{item.title}</h2>
            <p id="feature-description">This feature is being worked on.</p>
            <p>{item.detail}</p>
            <button className="planner-primary" onClick={close}>
              Got it
            </button>
          </div>
        </div>
      )}
    </FeatureContext.Provider>
  );
}
