import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
vi.mock('../src/map/VietnamMap', () => ({
  VietnamMap: ({
    header,
    onAddPlace,
  }: {
    header?: ReactNode;
    onAddPlace?: (place: { name: string }) => void;
  }) => (
    <section aria-label="Map sidebar">
      {header}
      {onAddPlace && (
        <button onClick={() => onAddPlace({ name: 'Goong Cafe' })}>Use map place</button>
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
  it('opens a prefilled activity draft without saving and protects an existing unsaved draft', async () => {
    render(<Itinerary tripId="trip" onBack={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'My trip' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Map sidebar' })).toContainElement(
      screen.getByRole('region', { name: 'Trip schedule' }),
    );
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
      'AI not connected yet',
    );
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
});
