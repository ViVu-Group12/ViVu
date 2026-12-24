import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

vi.mock('../src/map/VietnamMap', () => ({
  VietnamMap: ({ header }: { header?: ReactNode }) => (
    <section aria-label="Map sidebar">{header}</section>
  ),
}));

import { Itinerary } from '../src/itinerary/Itinerary';

const actA = {
  id: '11111111-1111-4111-8111-111111111111',
  tripDayId: 'day-1',
  title: 'Han Market',
  startAt: '2026-12-02T01:00:00.000Z',
  endAt: '2026-12-02T02:00:00.000Z',
  note: 'Morning shopping',
  position: 0,
  version: 0,
};
const actU = {
  id: '22222222-2222-4222-8222-222222222222',
  tripDayId: 'day-1',
  title: 'Lunch Break',
  startAt: '2026-12-02T05:00:00.000Z',
  endAt: '2026-12-02T06:00:00.000Z',
  note: 'Fixed lunch',
  position: 1,
  version: 0,
};
const actB = {
  id: '33333333-3333-4333-8333-333333333333',
  tripDayId: 'day-1',
  title: 'Dragon Bridge',
  startAt: '2026-12-02T08:00:00.000Z',
  endAt: '2026-12-02T09:00:00.000Z',
  note: 'Riverfront',
  position: 2,
  version: 0,
};

function tripPayload(
  role: 'OWNER' | 'EDITOR' | 'VIEWER' = 'OWNER',
  list = [actA, actU, actB],
  ver = 3,
) {
  return {
    id: 'trip-1',
    title: 'Da Nang Escape',
    destination: 'Da Nang',
    timezone: 'Asia/Ho_Chi_Minh',
    role,
    days: [{ id: 'day-1', date: '2026-12-02', itineraryVersion: ver, activities: list }],
  };
}

describe('US007 itinerary ordering preview, confirmation, and manual reorder UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('requests a read-only preview for selected activities, allows dismiss without saving, and applies on confirm', async () => {
    let currentActivities = [actA, actU, actB];
    let currentVersion = 3;
    const methods: string[] = [];

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      const method = options.method || 'GET';
      methods.push(`${method} ${url}`);

      if (url.endsWith('/itinerary')) {
        return new Response(
          JSON.stringify(tripPayload('OWNER', currentActivities, currentVersion)),
        );
      }
      if (url.endsWith('/ordering-suggestions') && method === 'POST') {
        return new Response(
          JSON.stringify({
            orderedActivityIds: [actB.id, actA.id],
            baseVersion: currentVersion,
            rationale: 'Visit Dragon Bridge first then Han Market.',
            warnings: ['Traffic near the river after 17:00.'],
            routeHints: ['Allow 15 minutes transit.'],
          }),
        );
      }
      if (url.endsWith('/activity-order') && method === 'PATCH') {
        const body = JSON.parse(String(options.body));
        expect(body).toEqual({
          selectedActivityIds: [actA.id, actB.id],
          orderedActivityIds: [actB.id, actA.id],
          expectedVersion: 3,
        });
        currentVersion = 4;
        currentActivities = [{ ...actB, position: 0 }, actU, { ...actA, position: 2 }];
        return new Response(
          JSON.stringify({ orderedActivityIds: [actB.id, actA.id], itineraryVersion: 4 }),
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<Itinerary tripId="trip-1" onBack={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByText('Han Market')).toBeInTheDocument();

    const suggestBtn = screen.getByRole('button', { name: 'Suggest Order' });
    expect(suggestBtn).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Select Han Market for reordering'));
    expect(suggestBtn).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Select Dragon Bridge for reordering'));
    expect(suggestBtn).toBeEnabled();

    fireEvent.change(screen.getByLabelText('Travel mode'), { target: { value: 'Walking' } });
    fireEvent.click(suggestBtn);

    const previewRegion = await screen.findByRole('region', { name: 'Suggested activity order' });
    expect(previewRegion).toHaveTextContent('Visit Dragon Bridge first then Han Market.');
    expect(previewRegion).toHaveTextContent('Traffic near the river after 17:00.');
    expect(previewRegion).toHaveTextContent('Allow 15 minutes transit.');
    expect(methods.filter((m) => m.startsWith('PATCH'))).toHaveLength(0);

    // Dismiss leaves data unsaved
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Preview' }));
    expect(
      screen.queryByRole('region', { name: 'Suggested activity order' }),
    ).not.toBeInTheDocument();
    expect(methods.filter((m) => m.startsWith('PATCH'))).toHaveLength(0);

    // Request again and confirm
    fireEvent.click(screen.getByRole('button', { name: 'Suggest Order' }));
    await screen.findByRole('region', { name: 'Suggested activity order' });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Apply Order' }));

    expect(await screen.findByText('Activity order updated.')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        methods.some((m) => m.includes('PATCH /api/trips/trip-1/days/day-1/activity-order')),
      ).toBe(true),
    );
    await waitFor(() => {
      const titles = screen
        .getAllByRole('article')
        .map((article) => article.querySelector('strong')?.textContent);
      expect(titles).toEqual(['Dragon Bridge', 'Lunch Break', 'Han Market']);
    });
  });

  it('keeps manual Move up/down usable when ordering assistance returns 503 and surfaces 409 stale conflicts', async () => {
    let conflictOnPatch = false;
    const patchBodies: unknown[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        if (url.endsWith('/itinerary')) {
          return new Response(JSON.stringify(tripPayload('EDITOR', [actA, actU], 3)));
        }
        if (url.endsWith('/ordering-suggestions')) {
          return new Response(
            JSON.stringify({
              code: 'ORDERING_ASSISTANCE_UNAVAILABLE',
              message:
                'Ordering assistance is unavailable. You can still reorder activities manually.',
            }),
            { status: 503 },
          );
        }
        if (url.endsWith('/activity-order') && method === 'PATCH') {
          if (conflictOnPatch) {
            return new Response(
              JSON.stringify({
                code: 'STALE_ITINERARY',
                message: 'This day has changed. Reload the latest itinerary before saving.',
              }),
              { status: 409 },
            );
          }
          patchBodies.push(JSON.parse(String(options.body)));
          return new Response(
            JSON.stringify({ orderedActivityIds: [actU.id, actA.id], itineraryVersion: 4 }),
          );
        }
        return new Response('{}', { status: 404 });
      }),
    );

    render(<Itinerary tripId="trip-1" onBack={vi.fn()} onExpired={vi.fn()} />);
    await screen.findByText('Han Market');

    fireEvent.click(screen.getByLabelText('Select Han Market for reordering'));
    fireEvent.click(screen.getByLabelText('Select Lunch Break for reordering'));
    fireEvent.click(screen.getByRole('button', { name: 'Suggest Order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You can still reorder activities manually.',
    );

    // Manual move down works without LLM
    fireEvent.click(screen.getByRole('button', { name: 'Move Han Market down' }));
    expect(await screen.findByText('Activity order updated.')).toBeInTheDocument();
    expect(patchBodies[0]).toEqual({
      selectedActivityIds: [actA.id, actU.id],
      orderedActivityIds: [actU.id, actA.id],
      expectedVersion: 3,
    });

    // Stale conflict triggers reload banner
    conflictOnPatch = true;
    fireEvent.click(screen.getByRole('button', { name: 'Move Lunch Break up' }));
    expect(await screen.findByRole('button', { name: 'Reload Latest' })).toBeInTheDocument();
  });

  it('hides ordering checkboxes, Suggest Order, and manual move buttons for Viewer role', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(tripPayload('VIEWER', [actA, actU], 3)))),
    );

    render(<Itinerary tripId="trip-1" onBack={vi.fn()} onExpired={vi.fn()} />);
    await screen.findByText(/Editing locked/);
    expect(screen.queryByRole('button', { name: 'Suggest Order' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Move / })).not.toBeInTheDocument();
  });

  it('clears an open ordering preview when opening the activity form', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        if (url.endsWith('/itinerary')) {
          return new Response(JSON.stringify(tripPayload('OWNER', [actA, actU], 3)));
        }
        if (url.endsWith('/ordering-suggestions') && method === 'POST') {
          return new Response(
            JSON.stringify({
              orderedActivityIds: [actU.id, actA.id],
              baseVersion: 3,
              rationale: 'Swap stops.',
              warnings: [],
              routeHints: [],
            }),
          );
        }
        return new Response('{}', { status: 404 });
      }),
    );

    render(<Itinerary tripId="trip-1" onBack={vi.fn()} onExpired={vi.fn()} />);
    await screen.findByText('Han Market');

    fireEvent.click(screen.getByLabelText('Select Han Market for reordering'));
    fireEvent.click(screen.getByLabelText('Select Lunch Break for reordering'));
    fireEvent.click(screen.getByRole('button', { name: 'Suggest Order' }));
    expect(
      await screen.findByRole('region', { name: 'Suggested activity order' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Add Activity' }));
    expect(
      screen.queryByRole('region', { name: 'Suggested activity order' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Make time for something good' }),
    ).toBeInTheDocument();
  });

  it('disables mutations while suggestion is in flight, clears preview on travel mode change, and alerts on invalid model output', async () => {
    let resolveSuggest!: (res: Response) => void;
    let calls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        if (url.endsWith('/itinerary')) {
          return new Response(JSON.stringify(tripPayload('OWNER', [actA, actU], 3)));
        }
        if (url.endsWith('/ordering-suggestions') && method === 'POST') {
          calls++;
          if (calls === 1) {
            return new Promise<Response>((resolve) => {
              resolveSuggest = resolve;
            });
          }
          return new Response(
            JSON.stringify({
              code: 'INVALID_ORDERING_OUTPUT',
              message:
                'Ordering assistance returned an unknown or duplicate activity ID and was rejected.',
            }),
            { status: 400 },
          );
        }
        return new Response('{}', { status: 404 });
      }),
    );

    render(<Itinerary tripId="trip-1" onBack={vi.fn()} onExpired={vi.fn()} />);
    await screen.findByText('Han Market');

    fireEvent.click(screen.getByLabelText('Select Han Market for reordering'));
    fireEvent.click(screen.getByLabelText('Select Lunch Break for reordering'));
    fireEvent.click(screen.getByRole('button', { name: 'Suggest Order' }));

    expect(screen.getByRole('button', { name: '+ Add Activity' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Han Market down' })).toBeDisabled();

    resolveSuggest(
      new Response(
        JSON.stringify({
          orderedActivityIds: [actU.id, actA.id],
          baseVersion: 3,
          rationale: 'Swap stops.',
          warnings: [],
        }),
      ),
    );
    expect(
      await screen.findByRole('region', { name: 'Suggested activity order' }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Travel mode'), { target: { value: 'Driving' } });
    expect(
      screen.queryByRole('region', { name: 'Suggested activity order' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Suggest Order' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ordering assistance returned an unknown or duplicate activity ID and was rejected.',
    );
    expect(screen.getByRole('button', { name: 'Move Han Market down' })).toBeEnabled();
  });
});
