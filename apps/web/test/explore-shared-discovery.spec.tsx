import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeatureProvider } from '../src/trips/FeatureNotice';
import { VietnamMapProvider } from '../src/map/PersistentVietnamMap';
import { Explore } from '../src/trips/Discovery';

function renderExplore(onAddPlace = vi.fn()) {
  const onUseDiscoveryArea = vi.fn();
  const view = render(
    <FeatureProvider>
      <VietnamMapProvider>
        <Explore
          onDetails={vi.fn()}
          onExplore={vi.fn()}
          onItinerary={vi.fn()}
          onAdd={vi.fn()}
          onAddPlace={onAddPlace}
          onUseDiscoveryArea={onUseDiscoveryArea}
        />
      </VietnamMapProvider>
    </FeatureProvider>,
  );
  // Open Explore search, Filters & place details, and Trip Assistant so shared controls are visible together.
  fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Filters & place details' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
  return { ...view, onUseDiscoveryArea };
}

function catalogPlace(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c33a0000-0000-4000-8000-000000000002',
    kind: 'DESTINATION',
    name: 'Bảo tàng Mỹ thuật Đà Nẵng',
    region: 'Đà Nẵng',
    address: '78 Lê Duẩn, Hải Châu, Đà Nẵng',
    lat: 16.0711,
    lng: 108.2177,
    indicativePrice: '20000',
    rating: null,
    updatedAt: null,
    websiteUrl: null,
    phone: null,
    evidence: [
      { sourceId: 'curated:fine-arts', url: 'https://danangfantasticity.com', observedAt: null },
    ],
    ...overrides,
  };
}

describe('Shared Explore AI + manual catalog controls (PR #71)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('offers Add to Trip for a live venue but never for a dish', async () => {
    const onAdd = vi.fn();
    const point = { lat: 16.1, lng: 108.2 };
    const item = { region: 'Đà Nẵng', match: 'MATCH', unknown: [], evidence: [], point };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        Response.json(
          url.includes('/discovery/search')
            ? {
                status: 'results',
                interpretedFilters: { region: 'Đà Nẵng' },
                requiresClarification: false,
                blocks: [],
                warnings: [],
                items: [
                  { ...item, id: 'live-venue', name: 'Cafe A', kind: 'RESTAURANT' },
                  { ...item, id: 'live-food', name: 'Dish B', kind: 'FOOD' },
                ],
              }
            : { items: [], total: 0 },
        ),
      ),
    );
    renderExplore(onAdd);
    const panel = within(screen.getByRole('region', { name: 'Explore filters' }));
    const chat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    fireEvent.change(chat.getByRole('textbox'), { target: { value: 'cafes and dishes' } });
    fireEvent.click(chat.getByRole('button', { name: 'Ask' }));
    fireEvent.click(await chat.findByText('View in Recommended'));
    expect(panel.getByRole('heading', { name: 'Dish B' })).toBeVisible();
    fireEvent.click(panel.getByRole('button', { name: 'Add to Trip' }));
    expect(onAdd).toHaveBeenCalledWith({ name: 'Cafe A', ...point });
  });

  it('populates visible manual controls from AI, deduplicates results, supports manual edits/pagination reset, and preserves exclusions on follow-up', async () => {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('/v1/discovery/regions')) {
        return Response.json({ items: ['Hội An', 'Đà Nẵng'] });
      }
      if (input.includes('/v1/discovery/records')) {
        const url = new URL(input, 'http://localhost');
        if (url.searchParams.get('excludedAllergens')) {
          return Response.json({ items: [], total: 0 });
        }
        if (url.searchParams.get('region') === 'Hội An') {
          return Response.json({
            items: [
              catalogPlace({
                id: 'c33a0000-0000-4000-8000-000000000003',
                name: 'Phố cổ Hội An',
                region: 'Hội An',
                indicativePrice: '80000',
              }),
            ],
            total: 1,
          });
        }
        return Response.json({
          items: [
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000001', name: 'Museum 1' }),
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000002', name: 'Museum 2' }),
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000003', name: 'Museum 3' }),
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000004', name: 'Museum 4' }),
          ],
          total: 6,
        });
      }
      if (input.includes('/api/discovery/search')) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        if (body.query?.includes('Đà Nẵng')) {
          return Response.json({
            status: 'unverified',
            interpretedFilters: {
              region: 'Đà Nẵng',
              kind: 'DESTINATION',
              priceLimit: 60000,
              excludedAllergens: ['shrimp'],
            },
            requiresClarification: false,
            clarificationQuestion: null,
            warnings: ['Confirm ingredients with the venue.'],
            blocks: [{ type: 'places', ids: ['c33a0000-0000-4000-8000-000000000002'] }],
            items: [
              {
                id: 'c33a0000-0000-4000-8000-000000000002',
                kind: 'DESTINATION',
                name: 'Bảo tàng Mỹ thuật Đà Nẵng',
                region: 'Đà Nẵng',
                priceVnd: 20000,
                match: 'UNVERIFIED',
                unknown: ['Ingredients and cross-contact'],
                evidence: [
                  {
                    sourceId: 'curated:fine-arts',
                    title: 'Official catalog source',
                    url: 'https://danangfantasticity.com',
                  },
                ],
              },
              {
                // Duplicate identity (same normalized name + region) must be deduplicated in the UI list.
                id: 'google:dup-fine-arts',
                kind: 'DESTINATION',
                name: 'Bảo tàng Mỹ thuật Đà Nẵng',
                region: 'Đà Nẵng',
                provider: 'GOOGLE',
                match: 'UNVERIFIED',
                unknown: ['Ingredients and cross-contact'],
                evidence: [
                  { sourceId: 'google', title: 'Google Maps', url: 'https://maps.google.com/?q=1' },
                ],
              },
            ],
          });
        }
        return Response.json({
          status: 'unverified',
          interpretedFilters: body.confirmedFilters ?? {},
          requiresClarification: false,
          clarificationQuestion: null,
          warnings: [],
          blocks: [],
          items: [],
        });
      }
      return Response.json({ items: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderExplore();
    const panel = screen.getByRole('region', { name: 'Explore filters' });
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });

    // Advance catalog pagination to page 2 first so we can verify pagination resets on new searches.
    await within(panel).findByText('Showing 4 of 6 places');
    fireEvent.click(within(panel).getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('page=2'))).toBe(true),
    );

    // 1. AI query populates visible manual controls + shows deduplicated active results + discloses active filters.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm điểm tham quan ở Đà Nẵng dưới 60000 VND, tôi dị ứng tôm' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));

    const view = await within(assistant).findByRole('button', { name: 'View in Recommended' });
    expect(within(assistant).queryByText('Editable filters')).toBeNull();
    expect(within(panel).getByLabelText('Region')).toHaveValue('');
    expect(within(panel).queryByText('Keep filters')).toBeNull();
    fireEvent.click(view);
    await waitFor(() => {
      expect(within(panel).getByLabelText('Region')).toHaveValue('Đà Nẵng');
      expect(within(panel).getByLabelText('Maximum price (VND)')).toHaveValue('60000');
    });
    expect(within(panel).getByRole('button', { name: 'Destination' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel).getByRole('button', { name: 'shrimp' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel).getByText(/Active filters:/i)).toBeInTheDocument();
    expect(within(panel).getByText('Showing 1 search results')).toBeInTheDocument();
    expect(
      within(panel).getAllByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' }),
    ).toHaveLength(1);

    // 2. Edit manual controls in Explore panel and submit manual catalog search without LLM.
    fireEvent.change(within(panel).getByLabelText('Region'), { target: { value: 'Hội An' } });
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u]) =>
            String(u).includes('/v1/discovery/records') &&
            new URL(String(u), 'http://localhost').searchParams.get('region') === 'Hội An' &&
            new URL(String(u), 'http://localhost').searchParams.get('excludedAllergens') ===
              'shrimp' &&
            new URL(String(u), 'http://localhost').searchParams.get('page') === '1',
        ),
      ).toBe(true),
    );
    expect(await within(panel).findByText(/No results with verified ingredient/)).toBeVisible();

    // 3. Follow-up AI query carries current manual filters & preserves mandatory allergen exclusions.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm thêm quán cà phê' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([u]) => String(u).includes('/api/discovery/search')),
      ).toHaveLength(2),
    );
    const secondAiCall = fetchMock.mock.calls
      .filter(([u]) => String(u).includes('/api/discovery/search'))
      .at(-1);
    const payload = JSON.parse(String(secondAiCall?.[1]?.body));
    expect(payload.confirmedFilters).toMatchObject({
      region: 'Hội An',
      kind: 'DESTINATION',
      priceLimit: 60000,
      excludedAllergens: ['shrimp'],
    });
  });

  it.each([
    ['có', true],
    ['không', false],
    ['no', false],
  ] as const)(
    'asks in chat and resumes the pending search after %s without old context',
    async (answer, keep) => {
      const requests: {
        query: string;
        previousQuery?: string;
        confirmedFilters?: { excludedAllergens?: string[] };
      }[] = [];
      const prompt =
        'Bạn có muốn tiếp tục loại trừ sữa trong lần tìm kiếm này không? Hãy trả lời “có” hoặc “không”.';
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.includes('/regions')) return Response.json({ items: ['Hà Nội'] });
          if (!url.includes('/discovery/search')) return Response.json({ items: [], total: 0 });
          const body = JSON.parse(String(init?.body));
          requests.push(body);
          const pending = requests.length === 2;
          return Response.json({
            status: pending ? 'clarification' : 'no_matches',
            interpretedFilters: {
              region: 'Hà Nội',
              excludedAllergens:
                requests.length <= 2 ? ['milk'] : (body.confirmedFilters?.excludedAllergens ?? []),
            },
            requiresClarification: pending,
            clarificationQuestion: pending ? prompt : null,
            items: [],
            warnings: [],
            blocks: pending ? [{ type: 'question', field: 'allergen', text: prompt }] : [],
          });
        }),
      );
      renderExplore();
      const panel = within(screen.getByRole('region', { name: 'Explore filters' }));
      const chat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
      const send = (value: string) => {
        fireEvent.change(chat.getByRole('textbox'), { target: { value } });
        fireEvent.click(chat.getByRole('button', { name: 'Ask' }));
      };
      send('Quán cà phê cho người dị ứng sữa ở Hà Nội');
      fireEvent.click(await chat.findByText('View in Recommended'));
      const milk = panel.getByRole('button', { name: 'Milk allergy' });
      expect(milk).toHaveAttribute('aria-pressed', 'true');
      send('quán cafe ở hanoi');
      await chat.findByText(prompt);
      expect(panel.queryByText(prompt)).toBeNull();
      expect(chat.getAllByText('View in Recommended')).toHaveLength(1);
      send('chưa chắc');
      expect(requests).toHaveLength(2);
      expect(milk).toHaveAttribute('aria-pressed', 'true');
      send(answer);
      await chat.findByLabelText('Natural-language search');
      expect(requests[2].query).toBe('quán cafe ở hanoi');
      expect(requests[2].previousQuery).toBeUndefined();
      expect(requests[2].confirmedFilters?.excludedAllergens ?? []).toEqual(keep ? ['milk'] : []);
      expect(milk).toHaveAttribute('aria-pressed', String(keep));
      send('gần Hồ Tây');
      await waitFor(() => expect(requests).toHaveLength(4));
      expect(requests[3].previousQuery).toBe('quán cafe ở hanoi');
      expect(requests[3].confirmedFilters?.excludedAllergens ?? []).toEqual(keep ? ['milk'] : []);
    },
  );

  it('US019-AC14 preserves a declined exclusion after a failed independent follow-up', async () => {
    const requests: { confirmedFilters?: { excludedAllergens?: string[] } }[] = [];
    const prompt = 'Should I keep excluding milk for this search? Reply “yes” or “no”.';
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (!url.includes('/discovery/search')) return Response.json({ items: [], total: 0 });
      requests.push(JSON.parse(String(init?.body)));
      if (requests.length === 3) throw new Error('offline');
      const pending = requests.length === 1;
      return Response.json({
        status: pending ? 'clarification' : 'no_matches',
        interpretedFilters: pending ? { excludedAllergens: ['milk'] } : {},
        requiresClarification: pending,
        clarificationQuestion: pending ? prompt : null,
        items: [],
        warnings: [],
        blocks: pending ? [{ type: 'question', field: 'allergen', text: prompt }] : [],
      });
    });
    renderExplore();
    const milk = screen.getByRole('button', { name: 'Milk allergy' });
    fireEvent.click(milk);
    const chat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    const send = (value: string) => {
      fireEvent.change(chat.getByRole('textbox'), { target: { value } });
      fireEvent.click(chat.getByRole('button', { name: 'Ask' }));
    };
    send('Hotels in Hue');
    await chat.findByText(prompt);
    send('no');
    await chat.findByText('View in Recommended');
    send('Near the river');
    expect(await chat.findByRole('alert')).toHaveTextContent('could not connect');
    expect(chat.getByRole('textbox')).toHaveValue('Near the river');
    fireEvent.click(chat.getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(requests).toHaveLength(4));
    expect(requests[3].confirmedFilters?.excludedAllergens ?? []).toEqual([]);
    expect(milk).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies directly, syncs follow-ups and leaves the search intact on new conversation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/regions'))
          return Response.json({ items: ['Hà Nội', 'Đà Nẵng', 'Hội An'] });
        if (url.includes('/discovery/search'))
          return Response.json({
            status: 'no_matches',
            interpretedFilters: { region: 'Đà Nẵng' },
            requiresClarification: false,
            items: [],
            warnings: [],
            blocks: [],
          });
        return Response.json({ items: [], total: 0 });
      }),
    );
    renderExplore();
    const panel = within(screen.getByRole('region', { name: 'Explore filters' }));
    const chat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    const region = () => panel.getByLabelText('Region');
    const choose = (value: string) => fireEvent.change(region(), { target: { value } });
    const ask = async (n: number) => {
      fireEvent.change(chat.getByLabelText('Natural-language search'), {
        target: { value: 'places ' + n },
      });
      fireEvent.click(chat.getByRole('button', { name: 'Ask' }));
      await waitFor(() => expect(chat.getAllByText('View in Recommended')).toHaveLength(n));
    };
    await panel.findByText('Hà Nội');
    choose('Hà Nội');
    await ask(1);
    expect(region()).toHaveValue('Hà Nội');
    fireEvent.click(chat.getByText('View in Recommended'));
    expect(region()).toHaveValue('Đà Nẵng');
    choose('Hội An');
    await ask(2);
    expect(region()).toHaveValue('Đà Nẵng');
    choose('Hội An');
    expect(panel.queryByText('Keep filters')).toBeNull();
    fireEvent.click(chat.getByText('New conversation'));
    await ask(1);
    expect(region()).toHaveValue('Hội An');
    expect(panel.queryByText('Back to previous search')).toBeNull();
  });

  it('retains resolved choices during clarification and ignores stale out-of-order AI responses', async () => {
    let resolveSlowAi!: (value: Response) => void;
    const slowAiPromise = new Promise<Response>((resolve) => {
      resolveSlowAi = resolve;
    });
    let aiCount = 0;
    const manualFilters: unknown[] = [];
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('/v1/discovery/regions')) {
        return Response.json({ items: ['Hải Phòng', 'Đà Nẵng'] });
      }
      if (input.includes('/v1/discovery/records')) {
        return Response.json({
          items: [
            catalogPlace({
              id: 'c33a0000-0000-4000-8000-000000000010',
              name: 'Bảo tàng Đà Nẵng (Manual)',
              region: 'Đà Nẵng',
            }),
          ],
          total: 1,
        });
      }
      if (input.includes('/api/discovery/search')) {
        const body = JSON.parse(String(init?.body));
        if (body.mode === 'manual') {
          manualFilters.push(body.confirmedFilters);
          return Response.json({
            status: 'results',
            interpretedFilters: body.confirmedFilters,
            requiresClarification: false,
            warnings: [],
            blocks: [],
            items: [
              {
                ...catalogPlace(),
                name: 'Bảo tàng Đà Nẵng (Manual)',
                match: 'MATCH',
                unknown: [],
                evidence: [],
              },
            ],
          });
        }
        aiCount += 1;
        if (aiCount === 1) {
          return Response.json({
            status: 'clarification',
            interpretedFilters: {
              cuisineRegion: 'Hải Phòng',
              excludedAllergens: ['shrimp'],
            },
            requiresClarification: true,
            clarificationQuestion: 'Which city or area should I search?',
            warnings: [],
            blocks: [
              { type: 'question', field: 'region', text: 'Which city or area should I search?' },
            ],
            items: [],
          });
        }
        return slowAiPromise;
      }
      return Response.json({ items: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderExplore();
    const panel = screen.getByRole('region', { name: 'Explore filters' });
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });

    // Clarification keeps resolved exclusions in shared controls.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm đặc sản Hải Phòng, dị ứng tôm' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await within(assistant).findByText('Which city or area should I search?');
    expect(within(panel).queryByText('Which city or area should I search?')).toBeNull();
    fireEvent.click(within(assistant).getByRole('button', { name: 'View in Recommended' }));
    expect(within(panel).getByRole('button', { name: 'shrimp' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Start a slow AI request, then immediately change Region manually in ExploreDiscoveryPanel.
    fireEvent.change(within(assistant).getByLabelText('Reply to continue'), {
      target: { value: 'Ở Hà Nội' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(aiCount).toBe(2));

    fireEvent.change(within(panel).getByLabelText('Region'), { target: { value: 'Đà Nẵng' } });
    await within(panel).findByRole('heading', { name: 'Bảo tàng Đà Nẵng (Manual)' });

    expect(manualFilters).toEqual([
      expect.objectContaining({
        region: 'Đà Nẵng',
        cuisineRegion: 'Hải Phòng',
        excludedAllergens: ['shrimp'],
      }),
    ]);

    // Now the stale AI response resolves with region='Hà Nội' — it MUST NOT overwrite manual edit or results.
    resolveSlowAi(
      Response.json({
        status: 'results',
        interpretedFilters: { region: 'Hà Nội', excludedAllergens: [] },
        requiresClarification: false,
        clarificationQuestion: null,
        warnings: [],
        blocks: [],
        items: [
          {
            id: 'stale-hanoi',
            kind: 'DESTINATION',
            name: 'Stale Hanoi Result',
            region: 'Hà Nội',
            match: 'MATCH',
            unknown: [],
            evidence: [],
          },
        ],
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(within(panel).getByLabelText('Region')).toHaveValue('Đà Nẵng');
    expect(within(panel).getByRole('button', { name: 'shrimp' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel).queryByText('Stale Hanoi Result')).toBeNull();
    expect(within(panel).getByRole('heading', { name: 'Bảo tàng Đà Nẵng (Manual)' })).toBeVisible();
  });

  it('keeps editable filters and working manual search on AI failure without mislabeling stale results', async () => {
    let aiCount = 0;
    const fetchMock = vi.fn(async (input: string) => {
      if (input.includes('/v1/discovery/regions')) {
        return Response.json({ items: ['Đà Nẵng'] });
      }
      if (input.includes('/v1/discovery/records')) {
        return Response.json({
          items: [catalogPlace({ name: 'Manual Catalog Museum' })],
          total: 1,
        });
      }
      if (input.includes('/api/discovery/search')) {
        aiCount += 1;
        if (aiCount === 1) {
          return Response.json({
            status: 'results',
            interpretedFilters: { region: 'Đà Nẵng', excludedAllergens: ['peanut'] },
            requiresClarification: false,
            clarificationQuestion: null,
            warnings: [],
            blocks: [],
            items: [
              {
                id: 'old-ai-place',
                kind: 'DESTINATION',
                name: 'Old AI Place',
                region: 'Đà Nẵng',
                match: 'MATCH',
                unknown: [],
                evidence: [],
              },
            ],
          });
        }
        return Response.json(
          { code: 'UPSTREAM_ERROR', message: 'AI service unavailable.' },
          { status: 500 },
        );
      }
      return Response.json({ items: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderExplore();
    const panel = screen.getByRole('region', { name: 'Explore filters' });
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });

    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Đà Nẵng không đậu phộng' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    fireEvent.click(await within(assistant).findByRole('button', { name: 'View in Recommended' }));
    await within(panel).findByRole('heading', { name: 'Old AI Place' });

    // Second AI request fails with 500: stale Old AI Place must NOT remain labeled as results of the failed request.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm thêm nhà hàng' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));

    await waitFor(() => {
      expect(within(panel).getByRole('alert')).toHaveTextContent('AI service unavailable.');
    });
    expect(within(assistant).getByRole('alert')).toHaveTextContent('AI service unavailable.');
    expect(within(assistant).queryByText('Editable filters')).toBeNull();
    expect(within(panel).queryByRole('heading', { name: 'Old AI Place' })).toBeNull();
    // Editable filters stay retained and manual catalog search works immediately.
    expect(within(panel).getByLabelText('Region')).toHaveValue('Đà Nẵng');
    expect(within(panel).getByRole('button', { name: 'Peanut allergy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(within(panel).getByRole('button', { name: 'Destination' }));
    expect(
      await within(panel).findByRole('heading', { name: 'Manual Catalog Museum' }),
    ).toBeVisible();
  });
});
