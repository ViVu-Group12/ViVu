import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
vi.mock('../src/map/VietnamMap', () => ({
  VietnamMap: ({
    header,
    onAddPlace,
  }: {
    header?: ReactNode;
    onAddPlace?: (place: { name: string; lat: number; lng: number }) => void;
  }) => (
    <section aria-label="Map sidebar">
      {header}
      {onAddPlace && (
        <button onClick={() => onAddPlace({ name: 'Goong Cafe', lat: 21, lng: 105 })}>
          Use map place
        </button>
      )}
    </section>
  ),
}));
import { Itinerary } from '../src/itinerary/Itinerary';
let role = 'OWNER';
const calls: string[] = [];
beforeEach(() => {
  role = 'OWNER';
  calls.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_path: unknown, options?: RequestInit) => {
      calls.push(options?.method || 'GET');
      return new Response(
        JSON.stringify({
          id: 'trip',
          title: 'My trip',
          destination: 'Hanoi',
          timezone: 'Asia/Ho_Chi_Minh',
          role,
          days: [{ id: 'day', date: '2026-12-02', itineraryVersion: 3, activities: [] }],
        }),
      );
    }),
  );
});
describe('US005 explicit Goong place selection', () => {
  it('shows stale recovery in place search and unlocks an unaffected day after discarding a draft', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async (_path: unknown, options?: RequestInit) =>
          new Response(
            JSON.stringify(
              options?.method === 'POST'
                ? { code: 'STALE_ITINERARY', message: 'Reload the newer itinerary.' }
                : {
                    id: 'trip',
                    title: 'My trip',
                    destination: 'Hanoi',
                    timezone: 'Asia/Ho_Chi_Minh',
                    role: 'OWNER',
                    days: [1, 2].map((n) => ({
                      id: `day-${n}`,
                      date: `2099-12-0${n}`,
                      itineraryVersion: 0,
                      activities: [],
                    })),
                  },
            ),
            { status: options?.method === 'POST' ? 409 : 200 },
          ),
      ),
    );
    render(<Itinerary tripId="trip" onBack={vi.fn()} onExpired={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: '+ Add Activity' }));
    fireEvent.change(screen.getByLabelText('Activity name'), {
      target: { value: 'Keep my stale draft' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Find places on map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save activity' }));
    expect(await screen.findByRole('button', { name: 'Reload Latest' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('A newer itinerary is available');
    expect(screen.getByLabelText('Activity name')).toHaveValue('Keep my stale draft');
    fireEvent.click(screen.getByRole('button', { name: 'Back to day plan' }));
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    fireEvent.click(screen.getByRole('button', { name: /Day 2/ }));
    expect(screen.queryByRole('button', { name: 'Reload Latest' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Add Activity' })).toBeEnabled();
  });
  it('opens a prefilled activity draft without saving and protects an existing unsaved draft', async () => {
    render(<Itinerary tripId="trip" onBack={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'My trip' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Map sidebar' })).toContainElement(
      screen.getByRole('region', { name: 'Trip schedule' }),
    );
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Use map place' }));
    expect(screen.getByLabelText('Activity name')).toHaveValue('Goong Cafe');
    expect(calls).toEqual(['GET']);
    fireEvent.change(screen.getByLabelText('Activity name'), {
      target: { value: 'My unsaved activity' },
    });
    vi.stubGlobal(
      'confirm',
      vi.fn(() => false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Use map place' }));
    expect(screen.getByLabelText('Activity name')).toHaveValue('My unsaved activity');
    expect(calls).toEqual(['GET']);
  });
  it.each(['map', 'Explore'])('includes the %s point only on explicit save', async (source) => {
    render(
      <Itinerary
        tripId="trip"
        onBack={vi.fn()}
        onExpired={vi.fn()}
        suggestedTitle={source === 'Explore' ? 'Goong Cafe' : undefined}
        suggestedPoint={source === 'Explore' ? { lat: 21, lng: 105 } : undefined}
      />,
    );
    if (source === 'map')
      fireEvent.click(await screen.findByRole('button', { name: 'Use map place' }));
    expect(await screen.findByLabelText('Activity name')).toHaveValue('Goong Cafe');
    expect(calls).toEqual(['GET']);
    fireEvent.click(screen.getByRole('button', { name: 'Save activity' }));
    const save = vi.mocked(fetch).mock.calls.find(([, options]) => options?.method === 'POST');
    expect(JSON.parse(String(save?.[1]?.body))).toMatchObject({
      lat: 21,
      lng: 105,
      expectedVersion: 3,
    });
    await screen.findByText('Activity saved.');
  });
  it('keeps Goong selection read-only for a Viewer', async () => {
    role = 'VIEWER';
    render(<Itinerary tripId="trip" onBack={vi.fn()} onExpired={vi.fn()} />);
    await screen.findByText(/Editing locked/);
    expect(screen.queryByRole('button', { name: 'Use map place' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Activity name')).not.toBeInTheDocument();
    expect(calls).toEqual(['GET']);
  });
  it('explains a read-only trip when a place suggestion arrives from Explore', async () => {
    role = 'VIEWER';
    render(
      <Itinerary tripId="trip" suggestedTitle="Goong Cafe" onBack={vi.fn()} onExpired={vi.fn()} />,
    );
    expect(
      await screen.findByText('This trip is read-only. Choose an editable trip to add activities.'),
    ).toHaveAttribute('role', 'status');
    expect(screen.queryByLabelText('Activity name')).not.toBeInTheDocument();
    expect(calls).toEqual(['GET']);
  });
  it('places day controls, distances, ordering, and stops inside the timeline scroll container while keeping tabs and footer outside', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              id: 'trip',
              title: 'My trip',
              destination: 'Hanoi',
              timezone: 'Asia/Ho_Chi_Minh',
              role: 'OWNER',
              days: [
                {
                  id: 'day-1',
                  date: '2026-12-02',
                  itineraryVersion: 2,
                  activities: [
                    {
                      id: 'act-1',
                      tripDayId: 'day-1',
                      title: 'Morning market',
                      startAt: '2026-12-02T02:00:00.000Z',
                      endAt: '2026-12-02T03:00:00.000Z',
                      note: '',
                      position: 0,
                      version: 0,
                    },
                    {
                      id: 'act-2',
                      tripDayId: 'day-1',
                      title: 'Lake walk',
                      startAt: '2026-12-02T04:00:00.000Z',
                      endAt: '2026-12-02T05:00:00.000Z',
                      note: '',
                      position: 1,
                      version: 0,
                    },
                  ],
                },
              ],
            }),
          ),
      ),
    );
    const onOpenGroup = vi.fn();
    const { container } = render(
      <Itinerary tripId="trip" onBack={vi.fn()} onExpired={vi.fn()} onOpenGroup={onOpenGroup} />,
    );
    await screen.findByText('Morning market');
    const timeline = container.querySelector('.itinerary-timeline');
    expect(timeline).not.toBeNull();
    expect(timeline).toContainElement(screen.getByRole('navigation', { name: 'Trip days' }));
    expect(timeline).toContainElement(screen.getByRole('region', { name: 'Road distances' }));
    expect(timeline).toContainElement(screen.getByLabelText('Order selected activities'));
    expect(timeline).toContainElement(screen.getByText('Morning market'));
    expect(timeline).not.toContainElement(screen.getByRole('tab', { name: 'Itinerary' }));
    expect(timeline).not.toContainElement(screen.getByRole('button', { name: '+ Add Activity' }));
    expect(screen.queryByRole('button', { name: 'Expenses' })).not.toBeInTheDocument();
    const groupButton = screen.getByRole('button', { name: 'Group' });
    expect(timeline).not.toContainElement(groupButton);
    fireEvent.click(groupButton);
    expect(onOpenGroup).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.collab-drawer')).toBeNull();
    expect(container.querySelector('.expenses-panel')).toBeNull();
  });
});
