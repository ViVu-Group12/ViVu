import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ProviderServicesPanel,
  type ProviderServiceListing,
} from '../src/providers/ProviderServicesPanel';
import { ProviderWorkspace } from '../src/providers/ProviderWorkspace';
import { FeatureProvider } from '../src/trips/FeatureNotice';

const baseListing: ProviderServiceListing = {
  id: 'svc-1',
  providerProfileId: 'prof-1',
  discoveryRecordId: null,
  name: 'Hoi An Kitchen',
  kind: 'RESTAURANT',
  region: 'Quang Nam',
  address: '45 Tran Phu',
  description: 'Local noodles',
  websiteUrl: 'https://kitchen.example.com',
  phone: '+842353888999',
  status: 'REJECTED',
  visibility: 'VISIBLE',
  version: 2,
  lastDecisionReason: 'Add clear menu item VND price',
  goongMatchChoice: 'UNDECIDED',
  linkedGoongPlaceId: null,
  updatedAt: '2026-12-10T10:00:00.000Z',
  menuItems: [{ name: 'Cao Lau', priceVnd: 55000 }],
  photoUrls: ['https://cdn.example.com/a.jpg'],
};

const existingProfile = {
  id: 'prof-1',
  ownerUserId: 'user-1',
  businessName: 'Hoi An Kitchen Group',
  address: '45 Tran Phu',
  contactEmail: 'owner@example.com',
  websiteUrl: null,
  phone: null,
  photoUrls: [],
  status: 'APPROVED',
  version: 1,
  lastDecisionReason: null,
};

describe('ProviderServicesPanel (US023 & US024)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('guides travelers without a Provider profile before exposing the service draft form', async () => {
    const fetcher = vi.fn(async (input: unknown) => {
      if (String(input).endsWith('/providers/profile')) return new Response(null, { status: 404 });
      return new Response('{}', { status: 200 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<ProviderServicesPanel />);
    expect(
      await screen.findByText(
        'Create and save your Business Profile before creating service listings.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save listing draft' })).not.toBeInTheDocument();
    expect(fetcher.mock.calls.some(([u]) => String(u).includes('/providers/services'))).toBe(false);
  });

  it('loads owned listings with decision reasons, creates draft, looks up Goong candidates with 503 retry, submits, and archives', async () => {
    let items: ProviderServiceListing[] = [baseListing];
    let failLookupOnce = true;

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      const method = options.method || 'GET';

      if (url === '/api/providers/profile') {
        return new Response(JSON.stringify(existingProfile));
      }
      if (url.startsWith('/api/providers/services?')) {
        return new Response(JSON.stringify({ items, page: 1, total: items.length }));
      }
      if (url === '/api/providers/services' && method === 'POST') {
        const body = JSON.parse(String(options.body));
        const created: ProviderServiceListing = {
          id: 'svc-2',
          providerProfileId: 'prof-1',
          discoveryRecordId: null,
          name: body.name,
          kind: body.kind,
          region: body.region,
          address: body.address,
          description: body.description,
          websiteUrl: body.websiteUrl ?? null,
          phone: body.phone ?? null,
          status: 'DRAFT',
          visibility: 'VISIBLE',
          version: 1,
          lastDecisionReason: null,
          goongMatchChoice: 'UNDECIDED',
          linkedGoongPlaceId: null,
          updatedAt: '2026-12-11T00:00:00.000Z',
          menuItems: body.menuItems ?? [],
          photoUrls: body.photoUrls ?? [],
        };
        items = [created, ...items];
        return new Response(JSON.stringify(created), { status: 201 });
      }
      if (url === '/api/providers/services/svc-2/place-candidates') {
        if (failLookupOnce) {
          failLookupOnce = false;
          return new Response(
            JSON.stringify({
              code: 'PLACE_LOOKUP_UNAVAILABLE',
              message: 'Goong place lookup is temporarily unavailable. Retry shortly.',
            }),
            { status: 503 },
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [
              {
                placeId: 'goong-123',
                name: 'Seaview Grill',
                address: '88 Beach Rd',
                lat: 16.05,
                lng: 108.24,
              },
            ],
            currentChoice: 'UNDECIDED',
            linkedGoongPlaceId: null,
          }),
        );
      }
      if (url === '/api/providers/services/svc-2/place-match' && method === 'PATCH') {
        items = items.map((x) =>
          x.id === 'svc-2'
            ? { ...x, version: 2, goongMatchChoice: 'LINK_GOONG', linkedGoongPlaceId: 'goong-123' }
            : x,
        );
        return new Response(
          JSON.stringify({
            listing: items.find((x) => x.id === 'svc-2'),
            goongMatchChoice: 'LINK_GOONG',
            linkedGoongPlaceId: 'goong-123',
          }),
        );
      }
      if (url === '/api/providers/services/svc-2/submission' && method === 'POST') {
        items = items.map((x) => (x.id === 'svc-2' ? { ...x, status: 'PENDING', version: 3 } : x));
        return new Response(JSON.stringify(items.find((x) => x.id === 'svc-2')));
      }
      if (url === '/api/providers/services/svc-1/archive' && method === 'POST') {
        items = items.map((x) => (x.id === 'svc-1' ? { ...x, status: 'ARCHIVED', version: 3 } : x));
        return new Response(JSON.stringify(items.find((x) => x.id === 'svc-1')));
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    Object.defineProperty(window, 'confirm', {
      value: confirmSpy,
      configurable: true,
      writable: true,
    });

    render(<ProviderServicesPanel />);

    expect(await screen.findByText('Hoi An Kitchen')).toBeInTheDocument();
    expect(screen.getByText(/Add clear menu item VND price/)).toBeInTheDocument();
    expect(screen.getByText(/Goong place match pending confirmation/)).toBeInTheDocument();

    // Create a new restaurant draft with a menu item
    fireEvent.change(screen.getByLabelText('Listing name'), { target: { value: 'Seaview Grill' } });
    fireEvent.change(screen.getByLabelText('Service address'), {
      target: { value: '88 Beach Rd' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Fresh grilled fish' },
    });
    fireEvent.change(screen.getByLabelText('Phone (optional)'), {
      target: { value: '+842363888111' },
    });
    fireEvent.change(screen.getByLabelText('Menu item 1 name'), {
      target: { value: 'Grilled Fish' },
    });
    fireEvent.change(screen.getByLabelText('Menu item 1 price VND'), {
      target: { value: '180000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save listing draft' }));

    expect(await screen.findByText('Draft service listing created.')).toBeInTheDocument();
    expect(screen.getByText('Seaview Grill')).toBeInTheDocument();

    // Trigger Goong candidate lookup -> hits 503 then retry succeeds and confirms link
    fireEvent.click(screen.getAllByRole('button', { name: 'Check matching Goong places' })[0]);
    expect(await screen.findByRole('button', { name: 'Retry lookup' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry lookup' }));
    expect(await screen.findByRole('button', { name: 'Confirm same place' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm same place' }));
    expect(
      await screen.findByText('Linked "Seaview Grill" to Goong place goong-123.'),
    ).toBeInTheDocument();

    // Submit svc-2 for Admin review
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    expect(
      await screen.findByText('Submitted "Seaview Grill" for Admin review.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Linked Goong: goong-123/)).toBeInTheDocument();

    // Cancelled archive leaves svc-1 intact; confirmed archive executes
    confirmSpy.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Archive Hoi An Kitchen' }));
    expect(screen.queryByText('Archived "Hoi An Kitchen".')).not.toBeInTheDocument();

    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Archive Hoi An Kitchen' }));
    expect(await screen.findByText('Archived "Hoi An Kitchen".')).toBeInTheDocument();
  });

  it('handles empty Goong candidates and confirms NEW_PLACE explicitly', async () => {
    let items: ProviderServiceListing[] = [{ ...baseListing, status: 'DRAFT' }];
    const patchBodies: unknown[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        if (url === '/api/providers/profile') return new Response(JSON.stringify(existingProfile));
        if (url.startsWith('/api/providers/services?')) {
          return new Response(JSON.stringify({ items, page: 1, total: items.length }));
        }
        if (url === '/api/providers/services/svc-1/place-candidates') {
          return new Response(
            JSON.stringify({
              candidates: [],
              currentChoice: 'UNDECIDED',
              linkedGoongPlaceId: null,
            }),
          );
        }
        if (url === '/api/providers/services/svc-1/place-match' && options.method === 'PATCH') {
          patchBodies.push(JSON.parse(String(options.body)));
          items = [{ ...items[0], version: 3, goongMatchChoice: 'NEW_PLACE' }];
          return new Response(
            JSON.stringify({
              listing: items[0],
              goongMatchChoice: 'NEW_PLACE',
              linkedGoongPlaceId: null,
            }),
          );
        }
        return new Response('{}', { status: 404 });
      }),
    );

    render(<ProviderServicesPanel />);
    expect(await screen.findByText('Hoi An Kitchen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Check matching Goong places' }));
    expect(
      await screen.findByText('No matching Goong places found for this address.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'None of these (save as new place)' }));
    expect(
      await screen.findByText('Marked "Hoi An Kitchen" as a separate new listing.'),
    ).toBeInTheDocument();
    expect(patchBodies).toEqual([{ expectedVersion: 2, choice: 'NEW_PLACE' }]);
  });

  it('paginates and steps back to page 1 when archiving the last item on page 2', async () => {
    const p2Listing: ProviderServiceListing = {
      ...baseListing,
      id: 'svc-21',
      name: 'Page 2 Cafe',
      status: 'APPROVED',
      goongMatchChoice: 'NEW_PLACE',
      linkedGoongPlaceId: null,
    };
    const seenUrls: string[] = [];
    let archived = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        seenUrls.push(url);
        if (url === '/api/providers/profile') return new Response(JSON.stringify(existingProfile));
        if (url === '/api/providers/services/svc-21/archive' && options.method === 'POST') {
          archived = true;
          return new Response(JSON.stringify({ ...p2Listing, status: 'ARCHIVED', version: 3 }));
        }
        if (url.includes('page=2')) {
          return new Response(
            JSON.stringify({
              items: archived ? [] : [p2Listing],
              page: 2,
              total: archived ? 20 : 21,
            }),
          );
        }
        return new Response(
          JSON.stringify({ items: [baseListing], page: 1, total: archived ? 20 : 21 }),
        );
      }),
    );
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    Object.defineProperty(window, 'confirm', {
      value: confirmSpy,
      configurable: true,
      writable: true,
    });

    render(<ProviderServicesPanel />);
    expect(await screen.findByText('Service Listings (21)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next listings' }));
    expect(await screen.findByText('Page 2 Cafe')).toBeInTheDocument();
    expect(screen.getByText(/Independent new listing/)).toBeInTheDocument();
    expect(seenUrls.some((u) => u.includes('/providers/services?page=2&pageSize=20'))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Archive Page 2 Cafe' }));
    expect(await screen.findByText('Hoi An Kitchen')).toBeInTheDocument();
    expect(seenUrls.at(-1)).toContain('/providers/services?page=1&pageSize=20');
  });

  it('forwards 401 session expiry via ProviderWorkspace -> ProviderServicesPanel and shows a fallback alert if onExpired is omitted', async () => {
    const onExpired = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        if (String(input).includes('/providers/services')) {
          return new Response(JSON.stringify({ code: 'AUTH_REQUIRED', message: 'Expired' }), {
            status: 401,
          });
        }
        return new Response(JSON.stringify(existingProfile));
      }),
    );

    render(
      <FeatureProvider>
        <ProviderWorkspace
          user={{
            id: 'user-1',
            email: 'owner@example.com',
            displayName: 'Owner',
            role: 'PROVIDER',
          }}
          onExpired={onExpired}
        />
      </FeatureProvider>,
    );
    await waitFor(() => expect(onExpired).toHaveBeenCalled());

    // Without onExpired callback, 401 renders a visible alert instead of failing silently
    render(<ProviderServicesPanel language="Tiếng Việt" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.',
    );
  });

  it('gates Save & Resubmit on a confirmed Goong place match and unchanged address', async () => {
    const confirmedRejected: ProviderServiceListing = {
      ...baseListing,
      goongMatchChoice: 'NEW_PLACE',
    };
    let items: ProviderServiceListing[] = [confirmedRejected];
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        calls.push({
          url,
          method,
          body: options.body ? JSON.parse(String(options.body)) : undefined,
        });

        if (url === '/api/providers/profile') return Response.json(existingProfile);
        if (url.startsWith('/api/providers/services?')) {
          return Response.json({ items, page: 1, total: items.length });
        }
        if (url === '/api/providers/services/svc-1' && method === 'PATCH') {
          items = [{ ...confirmedRejected, status: 'DRAFT', version: 3, lastDecisionReason: null }];
          return Response.json(items[0]);
        }
        if (url === '/api/providers/services/svc-1/submission' && method === 'POST') {
          items = [{ ...items[0], status: 'PENDING', version: 4 }];
          return Response.json(items[0]);
        }
        return new Response('{}', { status: 404 });
      }),
    );

    render(<ProviderServicesPanel />);
    expect(await screen.findByText('Hoi An Kitchen')).toBeInTheDocument();

    // Brand-new listing form must NOT offer direct Save & Submit before Goong match confirmation
    expect(
      screen.queryByRole('button', { name: /Save & Submit for Review/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save listing draft' })).toHaveClass(
      'planner-primary',
    );

    // Editing a rejected listing with confirmed Goong match enables Save & Resubmit
    fireEvent.click(screen.getByRole('button', { name: 'Fix & Resubmit' }));
    expect(screen.getByText(/Rejection feedback:/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save & Resubmit' })).toBeInTheDocument();

    // Changing the address hides Save & Resubmit (since server resets Goong match to UNDECIDED)
    fireEvent.change(screen.getByLabelText('Service address'), {
      target: { value: '99 New Address' },
    });
    expect(screen.queryByRole('button', { name: 'Save & Resubmit' })).not.toBeInTheDocument();
    expect(screen.getByText(/Changing the address resets the Goong place match/)).toBeVisible();

    // Restoring original address re-enables Save & Resubmit and executes PATCH + submission
    fireEvent.change(screen.getByLabelText('Service address'), {
      target: { value: confirmedRejected.address },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Resubmit' }));

    expect(
      await screen.findByText('Saved and submitted "Hoi An Kitchen" for Admin review.'),
    ).toBeInTheDocument();
    expect(
      calls.some((c) => c.url === '/api/providers/services/svc-1' && c.method === 'PATCH'),
    ).toBe(true);
    expect(
      calls.some(
        (c) =>
          c.url === '/api/providers/services/svc-1/submission' &&
          c.method === 'POST' &&
          (c.body as { expectedVersion?: number })?.expectedVersion === 3,
      ),
    ).toBe(true);
  });

  it('notes that the draft was saved if Save & Resubmit fails during submission', async () => {
    const confirmedRejected: ProviderServiceListing = {
      ...baseListing,
      goongMatchChoice: 'NEW_PLACE',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        if (url === '/api/providers/profile') return Response.json(existingProfile);
        if (url.startsWith('/api/providers/services?')) {
          return Response.json({ items: [confirmedRejected], page: 1, total: 1 });
        }
        if (url === '/api/providers/services/svc-1' && method === 'PATCH') {
          return Response.json({ ...confirmedRejected, status: 'DRAFT', version: 3 });
        }
        if (url === '/api/providers/services/svc-1/submission' && method === 'POST') {
          return new Response(
            JSON.stringify({ code: 'VALIDATION_ERROR', message: 'Add at least one menu item.' }),
            { status: 400 },
          );
        }
        return new Response('{}', { status: 404 });
      }),
    );

    render(<ProviderServicesPanel />);
    expect(await screen.findByText('Hoi An Kitchen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fix & Resubmit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save & Resubmit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Draft saved for "Hoi An Kitchen", but submission failed: Add at least one menu item.',
    );
  });
});
