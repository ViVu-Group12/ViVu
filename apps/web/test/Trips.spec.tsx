import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Trips } from '../src/Trips';
import { parseTripDate } from '../src/trips/dates';

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function fillTrip() {
  for (const [label, value] of Object.entries({
    'Group name': 'Coastal escape',
    Destination: 'Da Nang',
    'Start date': '2026-12-01',
    'End date': '2026-12-03',
  }))
    fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
}
async function openForm() {
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '+ Plan New Trip' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: '+ Plan New Trip' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Start Blank' }));
}
beforeEach(() => history.replaceState(null, '', '/'));
describe('Exact Travel Planner navigation', () => {
  it('creates a new trip directly without requiring an import-tab change', async () => {
    const trip = {
      id: '22222222-2222-4222-8222-222222222222',
      ownerId: 'owner',
      title: 'Coastal escape',
      destination: 'Da Nang',
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      timezone: 'Asia/Ho_Chi_Minh',
      version: 0,
    };
    let saved = false;
    const fetch = vi.fn(async (_url: unknown, options?: RequestInit) => {
      if (options?.method === 'POST') {
        saved = true;
        return response(trip, 201);
      }
      return response({ items: saved ? [trip] : [] });
    });
    vi.stubGlobal('fetch', fetch);
    render(<Trips onExpired={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '+ Plan New Trip' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create Group' })).toBeEnabled());
    expect(screen.getByRole('tab', { name: 'Start Blank' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fillTrip();
    fireEvent.click(screen.getByRole('button', { name: 'Create Group' }));
    expect(await screen.findByRole('heading', { name: 'Coastal escape' })).toBeInTheDocument();
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
  });
  it('rejects numeric timezone offsets before sending a trip write', async () => {
    const fetch = vi.fn(async () => response({ items: [] }));
    vi.stubGlobal('fetch', fetch);
    render(<Trips onExpired={vi.fn()} />);
    await openForm();
    fillTrip();
    fireEvent.change(screen.getByLabelText('Timezone', { exact: true }), {
      target: { value: '+07:00' },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Trip details' }));
    expect(await screen.findAllByText('Choose a valid destination timezone.')).not.toHaveLength(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('loads every trip page so later saved trips are visible', async () => {
    const base = {
      ownerId: 'owner',
      destination: 'Da Nang',
      startDate: '2099-12-01',
      endDate: '2099-12-03',
      timezone: 'Asia/Ho_Chi_Minh',
      version: 0,
    };
    const fetch = vi.fn(async (url: unknown) =>
      response(
        String(url).includes('page=2')
          ? {
              items: [{ ...base, id: 'second', title: 'Trip on page two' }],
              page: 2,
              pageSize: 1,
              total: 2,
            }
          : {
              items: [{ ...base, id: 'first', title: 'First trip' }],
              page: 1,
              pageSize: 1,
              total: 2,
            },
      ),
    );
    vi.stubGlobal('fetch', fetch);
    render(<Trips onExpired={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Trip on page two' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Upcoming (2)' })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('opens Create Travel Group from the My Trips card page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => response({ items: [] })),
    );
    render(<Trips onExpired={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'My Trips' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Group name')).not.toBeInTheDocument();
    await openForm();
    expect(screen.getByRole('heading', { name: 'Create Travel Group' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2. Invite Members' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '3. Import Plan into Group' })).toBeInTheDocument();
  });
  it('rejects unsupported native date input years without crashing the preview', () => {
    expect(parseTripDate('10000-12-01')).toBeNull();
    expect(parseTripDate('2026-02-30')).toBeNull();
    expect(parseTripDate('2026-12-01')).not.toBeNull();
  });
  it('rejects inverted dates before sending a create request', async () => {
    const fetch = vi.fn<(url: unknown, options?: RequestInit) => Promise<Response>>(async () =>
      response({ items: [] }),
    );
    vi.stubGlobal('fetch', fetch);
    render(<Trips onExpired={vi.fn()} />);
    await openForm();
    fillTrip();
    fireEvent.change(screen.getByLabelText('End date', { exact: true }), {
      target: { value: '2026-11-30' },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Trip details' }));
    expect(
      await screen.findByText('End date must be on or after the start date.'),
    ).toBeInTheDocument();
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(0);
  });
  it('preserves failed details and sends only one in-flight create request', async () => {
    let finish!: (value: Response) => void;
    const fetch = vi.fn(async (_url: unknown, options?: RequestInit) =>
      options?.method === 'POST'
        ? new Promise<Response>((resolve) => {
            finish = resolve;
          })
        : response({ items: [] }),
    );
    vi.stubGlobal('fetch', fetch);
    render(<Trips onExpired={vi.fn()} />);
    await openForm();
    fillTrip();
    const form = screen.getByRole('form', { name: 'Trip details' });
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
    finish(response({ code: 'UNAVAILABLE', message: 'Please try again shortly.' }, 503));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please try again shortly.');
    expect(screen.getByLabelText('Group name', { exact: true })).toHaveValue('Coastal escape');
    expect(screen.getByRole('button', { name: 'Create Group' })).toBeEnabled();
  });
});
