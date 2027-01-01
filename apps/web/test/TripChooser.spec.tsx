import { StrictMode, useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Trips } from '../src/Trips';
import { TripChooserDialog } from '../src/trips/TripChooserDialog';
import { saveTripDraft } from '../src/trips/draft';

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Lan Vu',
  email: 'traveler@example.com',
  role: 'TRAVELER' as const,
};

const tripA = {
  id: '22222222-2222-4222-8222-222222222222',
  ownerId: user.id,
  title: 'Da Nang escape',
  destination: 'Da Nang',
  startDate: '2099-12-01',
  endDate: '2099-12-03',
  timezone: 'Asia/Ho_Chi_Minh',
  version: 0,
  role: 'OWNER' as const,
  memberCount: 1,
  activityCount: 0,
};

const tripB = {
  id: '33333333-3333-4333-8333-333333333333',
  ownerId: user.id,
  title: 'Hoi An getaway',
  destination: 'Hoi An',
  startDate: '2099-12-10',
  endDate: '2099-12-12',
  timezone: 'Asia/Ho_Chi_Minh',
  version: 0,
  role: 'OWNER' as const,
  memberCount: 2,
  activityCount: 1,
};

function makeItinerary(trip: typeof tripA) {
  return {
    ...trip,
    days: [1, 2, 3].map((index) => ({
      id: `${trip.id}-day-${index}`,
      date:
        trip.startDate.slice(0, 8) +
        String(Number(trip.startDate.slice(8)) + index - 1).padStart(2, '0'),
      itineraryVersion: 0,
      activities: [],
    })),
  };
}

function stubTripsApi(initialTrips: (typeof tripA)[]) {
  let currentTrips = [...initialTrips];
  const fetch = vi.fn(async (input: unknown, options?: RequestInit) => {
    const url = String(input);
    const method = options?.method ?? 'GET';
    if (method === 'DELETE' && url.includes('/trips/')) {
      const id = url.split('/trips/')[1];
      currentTrips = currentTrips.filter((t) => t.id !== id);
      return new Response(null, { status: 204 });
    }
    if (url.endsWith('/itinerary')) {
      const match = currentTrips.find((t) => url.includes(`/trips/${t.id}/itinerary`));
      return new Response(JSON.stringify(makeItinerary(match ?? currentTrips[0])), { status: 200 });
    }
    if (url.endsWith('/trips') && method === 'GET') {
      return new Response(JSON.stringify({ items: currentTrips }), { status: 200 });
    }
    return new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function openExploreSearchPlace(query = 'Hội An') {
  fireEvent.click(screen.getByRole('button', { name: 'Explore' }));
  fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search Vietnam places' }), {
    target: { value: query },
  });
  return screen.getAllByRole('button', { name: 'Add to Trip' })[0];
}

function openExploreItineraryTab() {
  fireEvent.click(screen.getByRole('button', { name: 'Explore' }));
  fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
  return screen.getByRole('tab', { name: 'Itinerary' });
}

beforeEach(() => {
  history.replaceState(null, '', '/');
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('Trip Chooser and activeTripId synchronization', () => {
  it('shows "Your travel plans" in PlannerHeader and highlights no card on initial load', async () => {
    stubTripsApi([tripA, tripB]);
    render(<Trips user={user} onExpired={vi.fn()} />);

    const firstCard = (await screen.findByRole('heading', { name: tripA.title })).closest(
      'article',
    )!;
    const secondCard = screen.getByRole('heading', { name: tripB.title }).closest('article')!;

    expect(document.querySelector('.planner-active-trip')).toHaveTextContent('Your travel plans');
    expect(firstCard).not.toHaveClass('planner-trip-card--active');
    expect(secondCard).not.toHaveClass('planner-trip-card--active');
  });

  it('opens Create Travel Group when clicking Itinerary with 0 trips', async () => {
    stubTripsApi([]);
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: 'My Trips' });
    fireEvent.click(openExploreItineraryTab());

    expect(screen.getByRole('heading', { name: 'Create Travel Group' })).toBeInTheDocument();
  });

  it('auto-selects the sole trip and syncs activeTripId when clicking Itinerary with 1 trip', async () => {
    const fetch = stubTripsApi([tripA]);
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: tripA.title });
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent('Your travel plans');

    fireEvent.click(openExploreItineraryTab());

    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(location.hash).toBe(`#trip/${tripA.id}`);
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripA.title);

    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));
    const card = (await screen.findByRole('heading', { name: tripA.title })).closest('article')!;
    expect(card).toHaveClass('planner-trip-card--active');
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripA.title);
    expect(
      fetch.mock.calls.every(([, options]) => !options?.method || options.method === 'GET'),
    ).toBe(true);
  });

  it('prompts with an accessible Trip Chooser for 2+ trips, supports cancel/Escape with zero writes, and syncs activeTripId on selection', async () => {
    const fetch = stubTripsApi([tripA, tripB]);
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: tripA.title });
    const itineraryTab = openExploreItineraryTab();

    // Open chooser and cancel with Cancel button.
    itineraryTab.focus();
    fireEvent.click(itineraryTab);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByRole('button', { name: new RegExp(tripA.title) })).toHaveTextContent(
      'Da Nang',
    );
    expect(within(dialog).getByRole('button', { name: new RegExp(tripB.title) })).toHaveTextContent(
      'Hoi An',
    );
    expect(within(dialog).getByRole('button', { name: '+ Plan New Trip' })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent('Your travel plans');
    expect(itineraryTab).toHaveFocus();

    // Reopen chooser and dismiss with Escape key.
    fireEvent.click(itineraryTab);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent('Your travel plans');

    // Reopen chooser and select the second trip.
    fireEvent.click(itineraryTab);
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: new RegExp(tripB.title) }),
    );

    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(location.hash).toBe(`#trip/${tripB.id}`);
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);

    // Explore -> Recommended tab remains scoped to the chosen trip.
    fireEvent.click(screen.getByRole('tab', { name: 'Recommended' }));
    expect(location.hash).toBe(`#explore/${tripB.id}`);
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);

    // Travel Planner highlights the chosen trip card.
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));
    const firstCard = (await screen.findByRole('heading', { name: tripA.title })).closest(
      'article',
    )!;
    const secondCard = screen.getByRole('heading', { name: tripB.title }).closest('article')!;
    expect(firstCard).not.toHaveClass('planner-trip-card--active');
    expect(secondCard).toHaveClass('planner-trip-card--active');

    expect(
      fetch.mock.calls.every(([, options]) => !options?.method || options.method === 'GET'),
    ).toBe(true);
  });

  it('opens Trip Chooser when adding a place from unscoped PlaceDetail with 2+ trips and supports + Plan New Trip', async () => {
    stubTripsApi([tripA, tripB]);
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: tripA.title });
    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]);

    const addButton = screen.getByRole('button', { name: '+ Add to Day 1 Itinerary' });
    fireEvent.click(addButton);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Choose a trip for this stop/i)).toBeInTheDocument();

    // Selecting tripB opens its itinerary and pre-fills the activity suggestion draft.
    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(tripB.title) }));
    await screen.findByLabelText('Activity name');
    expect(location.hash).toBe(`#trip/${tripB.id}`);
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);
  });

  it('opens Create Travel Group from + Plan New Trip inside the Trip Chooser', async () => {
    stubTripsApi([tripA, tripB]);
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: tripA.title });
    fireEvent.click(openExploreItineraryTab());
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: '+ Plan New Trip' }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Create Travel Group' })).toBeInTheDocument();
  });

  it('clears activeTripId when the active trip is deleted', async () => {
    stubTripsApi([tripA, tripB]);
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    render(<Trips user={user} onExpired={vi.fn()} />);

    // Select tripB as active via Open Map -> Travel Planner.
    const secondCard = (await screen.findByRole('heading', { name: tripB.title })).closest(
      'article',
    )!;
    fireEvent.click(within(secondCard).getByRole('button', { name: 'Open Map' }));
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: tripB.title }).closest('article')).toHaveClass(
        'planner-trip-card--active',
      ),
    );

    // Delete active tripB.
    const activeCard = screen.getByRole('heading', { name: tripB.title }).closest('article')!;
    fireEvent.click(within(activeCard).getByLabelText(`Actions for ${tripB.title}`));
    fireEvent.click(within(activeCard).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: tripB.title })).not.toBeInTheDocument(),
    );
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent('Your travel plans');
    const remainingCard = screen.getByRole('heading', { name: tripA.title }).closest('article')!;
    expect(remainingCard).not.toHaveClass('planner-trip-card--active');
  });

  it('handles Add to Trip from unscoped Explore across 0, 1, and 2+ trips and preserves chooser focus on rerender', async () => {
    // 0 trips: opens Create Travel Group prefilled with the selected place title.
    stubTripsApi([]);
    const view = render(<Trips user={user} onExpired={vi.fn()} />);
    await screen.findByRole('heading', { name: 'My Trips' });
    fireEvent.click(openExploreSearchPlace());
    expect(screen.getByRole('heading', { name: 'Create Travel Group' })).toBeInTheDocument();
    expect(screen.getByLabelText('Destination', { exact: true })).not.toHaveValue('');
    view.unmount();

    // 1 trip: auto-selects the sole trip, syncs activeTripId, and opens the prefilled activity draft.
    history.replaceState(null, '', '/');
    stubTripsApi([tripA]);
    const oneTripView = render(<Trips user={user} onExpired={vi.fn()} />);
    await screen.findByRole('heading', { name: tripA.title });
    fireEvent.click(openExploreSearchPlace());
    const nameInput = await screen.findByLabelText('Activity name');
    expect(nameInput).not.toHaveValue('');
    expect(location.hash).toBe(`#trip/${tripA.id}`);
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripA.title);
    oneTripView.unmount();

    // 2+ trips: opens Trip Chooser and syncs activeTripId on selection.
    history.replaceState(null, '', '/');
    stubTripsApi([tripA, tripB]);
    const twoTripView = render(<Trips user={user} onExpired={vi.fn()} />);
    await screen.findByRole('heading', { name: tripA.title });
    fireEvent.click(openExploreSearchPlace());
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(tripB.title) }));
    await screen.findByLabelText('Activity name');
    expect(location.hash).toBe(`#trip/${tripB.id}`);
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);
    twoTripView.unmount();

    // TripChooserDialog preserves trigger focus and user focus across parent rerenders with inline onCancel.
    const trigger = document.createElement('button');
    trigger.textContent = 'Trigger';
    document.body.appendChild(trigger);
    trigger.focus();
    const { rerender } = render(
      <TripChooserDialog
        trips={[tripA, tripB]}
        onSelect={vi.fn()}
        onPlanNew={vi.fn()}
        onCancel={() => {}}
      />,
    );
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    cancelBtn.focus();
    rerender(
      <TripChooserDialog
        trips={[tripA, tripB]}
        onSelect={vi.fn()}
        onPlanNew={vi.fn()}
        onCancel={() => {}}
      />,
    );
    expect(cancelBtn).toHaveFocus();
    fireEvent.click(cancelBtn);
    expect(trigger).toHaveFocus();
    trigger.remove();
  });

  it('restores trigger focus on Escape under React.StrictMode', () => {
    function StrictHarness() {
      const [open, setOpen] = useState(false);
      return (
        <StrictMode>
          <button type="button" onClick={() => setOpen(true)}>
            Itinerary
          </button>
          {open && (
            <TripChooserDialog
              trips={[tripA, tripB]}
              onSelect={vi.fn()}
              onPlanNew={vi.fn()}
              onCancel={() => setOpen(false)}
            />
          )}
        </StrictMode>
      );
    }
    render(<StrictHarness />);
    const trigger = screen.getByRole('button', { name: 'Itinerary' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: new RegExp(tripA.title) })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('traps Tab/Shift+Tab focus and supports backdrop click and Close (×) dismissal', () => {
    const onCancel = vi.fn();
    const trigger = document.createElement('button');
    trigger.textContent = 'Trigger';
    document.body.appendChild(trigger);
    trigger.focus();

    const { rerender } = render(
      <TripChooserDialog
        trips={[tripA, tripB]}
        onSelect={vi.fn()}
        onPlanNew={vi.fn()}
        onCancel={onCancel}
      />,
    );

    const closeBtn = screen.getByRole('button', { name: 'Close trip chooser' });
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });

    // Tab on the last button wraps to the first button (close ×).
    cancelBtn.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeBtn).toHaveFocus();

    // Shift+Tab on the first button wraps to the last button (Cancel).
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(cancelBtn).toHaveFocus();

    // Clicking backdrop cancels and restores trigger focus.
    fireEvent.click(screen.getByRole('dialog').parentElement!);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveFocus();

    // Reopen and dismiss via Close trip chooser (×) button.
    rerender(<div />);
    trigger.focus();
    rerender(
      <TripChooserDialog
        trips={[tripA, tripB]}
        onSelect={vi.fn()}
        onPlanNew={vi.fn()}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close trip chooser' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(trigger).toHaveFocus();
    trigger.remove();
  });

  it('handles canceled delete, failed delete, and non-active trip deletion without clearing activeTripId', async () => {
    let deleteFails = true;
    let currentTrips = [tripA, tripB];
    const fetch = vi.fn(async (input: unknown, options?: RequestInit) => {
      const url = String(input);
      const method = options?.method ?? 'GET';
      if (method === 'DELETE' && url.includes('/trips/')) {
        if (deleteFails) {
          return new Response(JSON.stringify({ message: 'Delete failed on server' }), {
            status: 500,
          });
        }
        const id = url.split('/trips/')[1];
        currentTrips = currentTrips.filter((t) => t.id !== id);
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ items: currentTrips }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetch);

    render(<Trips user={user} onExpired={vi.fn()} />);

    // Activate tripB.
    const secondCard = (await screen.findByRole('heading', { name: tripB.title })).closest(
      'article',
    )!;
    fireEvent.click(within(secondCard).getByRole('button', { name: 'Open Map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: tripB.title }).closest('article')).toHaveClass(
        'planner-trip-card--active',
      ),
    );

    // 1. Canceled delete: zero DELETE calls, activeTripId preserved.
    const confirmMock = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmMock);
    const activeCard = screen.getByRole('heading', { name: tripB.title }).closest('article')!;
    fireEvent.click(within(activeCard).getByLabelText(`Actions for ${tripB.title}`));
    fireEvent.click(within(activeCard).getByRole('button', { name: 'Delete' }));
    expect(fetch.mock.calls.filter(([, opt]) => opt?.method === 'DELETE')).toHaveLength(0);
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);
    expect(activeCard).toHaveClass('planner-trip-card--active');

    // 2. Failed DELETE (500): error alert shown, activeTripId preserved.
    confirmMock.mockReturnValue(true);
    fireEvent.click(within(activeCard).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Delete failed on server');
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);
    expect(screen.getByRole('heading', { name: tripB.title }).closest('article')).toHaveClass(
      'planner-trip-card--active',
    );

    // 3. Delete non-active tripA while tripB is active: activeTripId remains on tripB.
    deleteFails = false;
    const nonActiveCard = screen.getByRole('heading', { name: tripA.title }).closest('article')!;
    fireEvent.click(within(nonActiveCard).getByLabelText(`Actions for ${tripA.title}`));
    fireEvent.click(within(nonActiveCard).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: tripA.title })).not.toBeInTheDocument(),
    );
    expect(document.querySelector('.planner-active-trip')).toHaveTextContent(tripB.title);
    expect(screen.getByRole('heading', { name: tripB.title }).closest('article')).toHaveClass(
      'planner-trip-card--active',
    );
  });

  it('merges destination into a saved draft on addPlace + Plan New Trip and bypasses chooser when activeTrip is set', async () => {
    saveTripDraft(user.id, {
      title: 'Saved Family Trip',
      destination: 'Old area',
      startDate: '2099-12-20',
      endDate: '2099-12-24',
      timezone: 'Asia/Ho_Chi_Minh',
    });
    stubTripsApi([tripA, tripB]);
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: tripA.title });
    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '+ Add to Day 1 Itinerary' }));

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: '+ Plan New Trip' }),
    );
    expect(screen.getByRole('heading', { name: 'Create Travel Group' })).toBeInTheDocument();
    expect(screen.getByLabelText('Group name', { exact: true })).toHaveValue('Saved Family Trip');
    expect(screen.getByLabelText('Destination', { exact: true })).toHaveValue(
      'Da Nang · Dragon Bridge',
    );
    expect(screen.getByLabelText('Start date', { exact: true })).toHaveValue('2099-12-20');
    expect(screen.getByLabelText('End date', { exact: true })).toHaveValue('2099-12-24');

    // Back to My Trips, activate tripB, then verify clicking Itinerary in Explore bypasses chooser.
    fireEvent.click(screen.getByRole('button', { name: '← Back to My Trips' }));
    const secondCard = screen.getByRole('heading', { name: tripB.title }).closest('article')!;
    fireEvent.click(within(secondCard).getByRole('button', { name: 'Open Map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));

    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(location.hash).toBe(`#trip/${tripB.id}`);
  });
});
