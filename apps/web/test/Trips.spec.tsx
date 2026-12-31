import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Trips } from '../src/Trips';
import { parseTripDate } from '../src/trips/dates';

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function fillTrip() {
  for (const [label, value] of Object.entries({
    'Group name': 'Coastal escape',
    Destination: 'Da Nang',
    'Start date': '2099-12-01',
    'End date': '2099-12-03',
  }))
    fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
}
async function openForm() {
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '+ Plan New Trip' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: '+ Plan New Trip' }));
}
beforeEach(() => history.replaceState(null, '', '/'));
describe('Exact Travel Planner navigation', () => {
  it('creates a new trip directly without requiring an import-tab change', async () => {
    const trip = {
      id: '22222222-2222-4222-8222-222222222222',
      ownerId: 'owner',
      title: 'Coastal escape',
      destination: 'Da Nang',
      startDate: '2099-12-01',
      endDate: '2099-12-03',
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
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Trip Assistant/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Import Plan/i })).not.toBeInTheDocument();
    fillTrip();
    fireEvent.click(screen.getByRole('button', { name: 'Create Group' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
    expect(screen.getByRole('heading', { name: '3. Trip Plan' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /VND/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Split equally/i })).not.toBeInTheDocument();
    expect(screen.getByText('VND (₫)')).toBeInTheDocument();
    expect(screen.getByText('Split equally')).toBeInTheDocument();
    fireEvent.click(screen.getByText('VND (₫)'));
    fireEvent.click(screen.getByText('Split equally'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('displays persisted VND budgets on My Trips cards, stats header, and edit summary', async () => {
    const first = {
      id: '11111111-1111-4111-8111-111111111111',
      ownerId: 'owner',
      role: 'OWNER' as const,
      title: 'Da Nang getaway',
      destination: 'Da Nang',
      startDate: '2099-12-01',
      endDate: '2099-12-03',
      timezone: 'Asia/Ho_Chi_Minh',
      budget: '5000000',
      version: 1,
    };
    const second = {
      id: '22222222-2222-4222-8222-222222222222',
      ownerId: 'owner',
      role: 'OWNER' as const,
      title: 'Hoi An weekend',
      destination: 'Hoi An',
      startDate: '2099-12-05',
      endDate: '2099-12-06',
      timezone: 'Asia/Ho_Chi_Minh',
      budget: null,
      version: 0,
    };
    const third = {
      id: '33333333-3333-4333-8333-333333333333',
      ownerId: 'owner',
      role: 'OWNER' as const,
      title: 'Zero budget walk',
      destination: 'Hue',
      startDate: '2099-12-08',
      endDate: '2099-12-09',
      timezone: 'Asia/Ho_Chi_Minh',
      budget: '0',
      version: 1,
    };
    const fetch = vi.fn(async (url: unknown) => {
      if (String(url).endsWith(`/trips/${first.id}`)) return response(first);
      return response({ items: [first, second, third] });
    });
    vi.stubGlobal('fetch', fetch);
    render(
      <Trips
        user={{ id: 'owner', displayName: 'Lan', email: 'lan@example.com', role: 'TRAVELER' }}
        onExpired={vi.fn()}
      />,
    );

    const firstCard = (await screen.findByRole('heading', { name: 'Da Nang getaway' })).closest(
      'article',
    )!;
    const secondCard = screen.getByRole('heading', { name: 'Hoi An weekend' }).closest('article')!;
    const thirdCard = screen.getByRole('heading', { name: 'Zero budget walk' }).closest('article')!;

    expect(screen.getByText('3 Trips · Total budget 5.000.000 VND')).toBeInTheDocument();
    expect(within(firstCard).getByText('5.000.000 VND')).toBeInTheDocument();
    expect(within(secondCard).getByText('Not set')).toBeInTheDocument();
    expect(within(thirdCard).getByText('0 VND')).toBeInTheDocument();

    fireEvent.click(within(firstCard).getByLabelText('Actions for Da Nang getaway'));
    fireEvent.click(within(firstCard).getByRole('button', { name: 'Edit' }));
    await screen.findByDisplayValue('Da Nang getaway');
    expect(screen.getByText('Budget: 5.000.000 VND')).toBeInTheDocument();
    expect(screen.queryByText('Budget not set')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('rejects unsupported native date input years without crashing the preview', () => {
    expect(parseTripDate('10000-12-01')).toBeNull();
    expect(parseTripDate('2026-02-30')).toBeNull();
    expect(parseTripDate('2099-12-01')).not.toBeNull();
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
      target: { value: '2099-11-30' },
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

describe('US004-AC08 editing a versioned trip', () => {
  const trip = {
    id: '22222222-2222-4222-8222-222222222222',
    ownerId: 'owner',
    role: 'OWNER',
    title: 'Coastal escape',
    destination: 'Da Nang',
    startDate: '2099-12-01',
    endDate: '2099-12-03',
    timezone: 'Asia/Ho_Chi_Minh',
    version: 0,
  };
  const user = {
    id: 'owner',
    displayName: 'Lan',
    email: 'lan@example.com',
    role: 'TRAVELER' as const,
  };
  const edit = async () => {
    fireEvent.click(await screen.findByLabelText('Actions for Coastal escape'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  };
  const save = () => screen.getByRole('button', { name: 'Save changes' });
  const name = () => screen.getByLabelText('Group name', { exact: true });
  beforeEach(() => sessionStorage.clear());

  it('loads the latest version before editing and preserves a stale draft through a failed refresh', async () => {
    const current = { ...trip, title: 'Latest title', version: 1 };
    const concurrent = { ...current, destination: 'Hue', version: 2 };
    const request = vi
      .fn()
      .mockResolvedValueOnce(response({ items: [trip] }))
      .mockResolvedValueOnce(response(current))
      .mockResolvedValueOnce(response({ code: 'STALE_TRIP_VERSION', message: 'Stale' }, 409))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(response(concurrent))
      .mockResolvedValueOnce(response({ ...concurrent, title: 'My edit', version: 3 }))
      .mockResolvedValueOnce(
        response({ items: [{ ...concurrent, title: 'My edit', version: 3 }] }),
      );
    vi.stubGlobal('fetch', request);
    render(<Trips user={user} onExpired={vi.fn()} />);
    await edit();
    await screen.findByDisplayValue('Latest title');
    fireEvent.change(name(), { target: { value: 'My edit' } });
    fireEvent.click(save());
    const review = await screen.findByRole('button', { name: 'Review latest trip' });
    expect(JSON.parse(request.mock.calls[2][1].body).expectedVersion).toBe(1);
    expect(save()).toBeDisabled();
    expect(name()).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Stale');
    fireEvent.click(review);
    await screen.findByText(/could not connect/i);
    expect(name()).toHaveValue('My edit');
    expect(name()).toBeDisabled();
    fireEvent.click(review);
    await screen.findByText('Review your changes before saving.');
    expect(name()).toBeEnabled();
    expect(name()).toHaveValue('My edit');
    expect(screen.getByLabelText('Destination', { exact: true })).toHaveValue('Hue');
    expect(request.mock.calls.filter(([, options]) => options.method === 'PATCH')).toHaveLength(1);
    fireEvent.click(save());
    await screen.findByRole('heading', { name: 'My edit' });
    expect(JSON.parse(request.mock.calls[5][1].body)).toMatchObject({
      expectedVersion: 2,
      title: 'My edit',
      destination: 'Hue',
    });
  });

  it('keeps date conflicts editable at version zero and flags a saved draft after another change', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(response({ items: [trip] }))
      .mockResolvedValueOnce(response(trip))
      .mockResolvedValueOnce(response({ code: 'CONFLICT', message: 'Move activities first' }, 409))
      .mockResolvedValueOnce(response({ ...trip, title: 'Another title', version: 1 }));
    vi.stubGlobal('fetch', request);
    render(<Trips user={user} onExpired={vi.fn()} />);
    await edit();
    await screen.findByDisplayValue(trip.title);
    fireEvent.change(name(), { target: { value: 'Draft title' } });
    fireEvent.click(save());
    await screen.findByText('Move activities first');
    expect(JSON.parse(request.mock.calls[2][1].body).expectedVersion).toBe(0);
    expect(save()).toBeEnabled();
    expect(screen.queryByText('Review latest trip')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await edit();
    await screen.findByText(/Currently saved: Another title/);
    expect(name()).toHaveValue('Draft title');
  });

  it('does not open cached details if access was lost', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(response({ items: [trip] }))
      .mockResolvedValueOnce(response({ message: 'Trip not found' }, 404));
    vi.stubGlobal('fetch', request);
    render(<Trips user={user} onExpired={vi.fn()} />);
    await edit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Trip not found');
    expect(screen.queryByRole('form', { name: 'Trip details' })).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('preserves owner edit on same-field conflict and keeps draft locked if review loses access', async () => {
    const concurrent = { ...trip, title: 'Server title', version: 1 };
    const request = vi
      .fn()
      .mockResolvedValueOnce(response({ items: [trip] }))
      .mockResolvedValueOnce(response(trip))
      .mockResolvedValueOnce(response({ code: 'STALE_TRIP_VERSION', message: 'Stale' }, 409))
      .mockResolvedValueOnce(response({ message: 'Trip not found' }, 404))
      .mockResolvedValueOnce(response(concurrent))
      .mockResolvedValueOnce(response({ ...concurrent, title: 'Owner title', version: 2 }))
      .mockResolvedValueOnce(
        response({ items: [{ ...concurrent, title: 'Owner title', version: 2 }] }),
      );
    vi.stubGlobal('fetch', request);
    render(<Trips user={user} onExpired={vi.fn()} />);
    await edit();
    await screen.findByDisplayValue(trip.title);
    fireEvent.change(name(), { target: { value: 'Owner title' } });
    fireEvent.click(save());
    const review = await screen.findByRole('button', { name: 'Review latest trip' });
    fireEvent.click(review);
    expect(await screen.findByRole('alert')).toHaveTextContent('Trip not found');
    expect(name()).toHaveValue('Owner title');
    expect(save()).toBeDisabled();
    fireEvent.click(review);
    await screen.findByText(/Currently saved: Server title/);
    expect(name()).toHaveValue('Owner title');
    expect(request.mock.calls.filter(([, options]) => options?.method === 'PATCH')).toHaveLength(1);
    fireEvent.click(save());
    await screen.findByRole('heading', { name: 'Owner title' });
    expect(JSON.parse(request.mock.calls[5][1].body)).toMatchObject({
      expectedVersion: 1,
      title: 'Owner title',
    });
  });

  it('ignores header back navigation while refreshing a stale edit', async () => {
    let resolveRefresh!: (value: Response) => void;
    const concurrent = { ...trip, destination: 'Hue', version: 1 };
    const request = vi
      .fn()
      .mockResolvedValueOnce(response({ items: [trip] }))
      .mockResolvedValueOnce(response(trip))
      .mockResolvedValueOnce(response({ code: 'STALE_TRIP_VERSION', message: 'Stale' }, 409))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveRefresh = resolve;
          }),
      );
    vi.stubGlobal('fetch', request);
    render(<Trips user={user} onExpired={vi.fn()} />);
    await edit();
    await screen.findByDisplayValue(trip.title);
    fireEvent.change(name(), { target: { value: 'Pending edit' } });
    fireEvent.click(save());
    const review = await screen.findByRole('button', { name: 'Review latest trip' });
    fireEvent.click(review);
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));
    expect(screen.getByRole('form', { name: 'Trip details' })).toBeInTheDocument();
    resolveRefresh(response(concurrent));
    await screen.findByText('Review your changes before saving.');
    expect(name()).toHaveValue('Pending edit');
    expect(screen.getByLabelText('Destination', { exact: true })).toHaveValue('Hue');
  });

  it('keeps trip cards visible while opening Edit and syncs refreshed metadata on Back', async () => {
    let resolveTrip!: (value: Response) => void;
    const latest = { ...trip, title: 'Refreshed title', version: 2 };
    const request = vi
      .fn()
      .mockResolvedValueOnce(response({ items: [trip] }))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveTrip = resolve;
          }),
      );
    vi.stubGlobal('fetch', request);
    render(<Trips user={user} onExpired={vi.fn()} />);
    await edit();
    expect(screen.queryByRole('status', { name: 'Loading trips' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Coastal escape' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
    resolveTrip(response(latest));
    await screen.findByDisplayValue('Refreshed title');
    fireEvent.click(screen.getByRole('button', { name: '← Back to My Trips' }));
    expect(await screen.findByRole('heading', { name: 'Refreshed title' })).toBeInTheDocument();
  });
});
