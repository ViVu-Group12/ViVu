import { describe, expect, it, jest } from '@jest/globals';
import { DiscoveryController } from '../src/discovery/discovery.controller.js';
import { DiscoveryService } from '../src/discovery/discovery.service.js';
import { DiscoveryProviders, matchesRegion } from '../src/discovery/providers.js';
import type { Interpretation } from '../src/discovery/types.js';
import { parseInterpretation, parseRequest } from '../src/discovery/validation.js';

const food = { region: 'Hải Phòng', cuisineRegion: 'Hải Phòng', kind: 'FOOD' } as const;

function setup(interpretation: Interpretation) {
  const providers = new DiscoveryProviders();
  const interpret = jest.spyOn(providers, 'interpret').mockResolvedValue(interpretation);
  jest.spyOn(providers, 'places').mockResolvedValue([]);
  return { providers, interpret, service: new DiscoveryService(providers) };
}

describe('US019 discovery', () => {
  it.each(['quán cafe ở Hanoi', 'quan ca phe o ha noi', 'Tìm khách sạn ở Đà Nẵng'])(
    'asks whether to keep milk before a standalone search: %s',
    async (query) => {
      const { service, providers } = setup({ intent: 'discover', filters: { region: 'Hà Nội' } });
      const reply = await service.search({
        mode: 'natural',
        query,
        previousQuery: 'quán cà phê cho người dị ứng sữa ở Hà Nội',
        confirmedFilters: { excludedAllergens: ['milk'], priceLimit: 50000 },
      });
      expect(reply.status).toBe('clarification');
      expect(reply.clarificationQuestion).toContain('sữa');
      expect(reply.interpretedFilters.excludedAllergens).toEqual(['milk']);
      expect(reply.items).toHaveLength(0);
      expect(providers.places).not.toHaveBeenCalled();
    },
  );

  it.each(['Tìm quán rẻ hơn', 'Có quán nào gần Hồ Tây không?', 'Ở Hà Nội'])(
    'keeps exclusions on refinement: %s',
    async (query) => {
      const { service } = setup({ intent: 'discover', filters: { region: 'Hà Nội' } });
      const reply = await service.search({
        mode: 'natural',
        query,
        previousQuery: 'cafe in Hanoi',
        confirmedFilters: { excludedAllergens: ['milk'], priceLimit: 50000 },
      });
      expect(reply.interpretedFilters).toMatchObject({
        excludedAllergens: ['milk'],
        priceLimit: 50000,
      });
      expect(reply.requiresClarification).toBe(false);
    },
  );

  it('uses the validated new-search intent without handing removal authority to the model', async () => {
    const { service } = setup(
      parseInterpretation({
        intent: 'discover',
        newSearch: true,
        filters: { region: 'Hue', kind: 'HOTEL' },
      }),
    );
    const request = {
      mode: 'natural' as const,
      query: 'Lodging in Hue',
      previousQuery: 'cafe in Hanoi',
    };
    const result = await service.search({
      ...request,
      confirmedFilters: { priceLimit: 50000, kind: 'RESTAURANT' },
    });
    expect(result.interpretedFilters.priceLimit).toBeUndefined();
    const guarded = await service.search({
      ...request,
      confirmedFilters: { excludedAllergens: ['milk'] },
    });
    expect(guarded.clarificationQuestion).toContain('milk');
    expect(() =>
      parseInterpretation({ intent: 'discover', filters: {}, newSearch: 'yes' }),
    ).toThrow();
  });

  it('recognizes milk in an unaccented Vietnamese allergy request', async () => {
    const { service } = setup({ intent: 'discover', filters: { region: 'Hà Nội' } });
    const reply = await service.search({
      mode: 'natural',
      query: 'quan ca phe cho nguoi di ung sua o ha noi',
    });
    expect(reply.interpretedFilters.excludedAllergens).toEqual(['milk']);
    expect(reply.requiresClarification).toBe(false);
  });

  it('keeps explicit allergy exclusions and labels unknown evidence (AC01, AC02)', async () => {
    const { service } = setup({ intent: 'discover', filters: food });
    const reply = await service.search({
      mode: 'natural',
      query: 'Tìm đặc sản Hải Phòng. Tôi dị ứng tôm.',
    });
    expect(reply.interpretedFilters.excludedAllergens).toEqual(['shrimp']);
    expect(reply.status).toBe('unverified');
    expect(reply.items.map(({ name }) => name)).not.toContain('Bánh đa cua');
    expect(reply.items).toHaveLength(2);
    expect(
      reply.items.every(
        (item) =>
          item.match === 'UNVERIFIED' &&
          item.ingredientKnowledge === 'UNKNOWN' &&
          item.crossContactKnowledge === 'UNKNOWN',
      ),
    ).toBe(true);
  });

  it('retains confirmed allergens when a follow-up supplies the missing region (AC03, AC08)', async () => {
    const { service, interpret } = setup({
      intent: 'discover',
      filters: { cuisineRegion: 'Hải Phòng', kind: 'FOOD' },
      clarification: 'region',
    });
    const first = await service.search({
      mode: 'natural',
      query: 'Tìm đặc sản Hải Phòng. Tôi dị ứng tôm.',
    });
    expect(first.status).toBe('clarification');
    expect(first.items).toHaveLength(0);
    expect(first.blocks.map((block) => block.type)).toEqual(['sources', 'question']);
    interpret.mockResolvedValue({ intent: 'discover', filters: { region: 'Hải Phòng' } });
    const next = await service.search({
      mode: 'natural',
      query: 'Ở Hải Phòng',
      previousQuery: 'Tìm đặc sản Hải Phòng. Tôi dị ứng tôm.',
      confirmedFilters: first.interpretedFilters,
    });
    expect(next.interpretedFilters).toMatchObject({
      cuisineRegion: 'Hải Phòng',
      excludedAllergens: ['shrimp'],
    });
    expect(next.items.every(({ match }) => match === 'UNVERIFIED')).toBe(true);
  });

  it('asks for an unresolved allergen before returning candidates (AC03)', async () => {
    const { service } = setup({ intent: 'discover', filters: food, clarification: 'allergen' });
    const reply = await service.search({
      mode: 'natural',
      query: 'Tôi bị dị ứng, tìm đặc sản Hải Phòng.',
    });
    expect(reply.blocks).toEqual([
      expect.objectContaining({ type: 'question', field: 'allergen' }),
    ]);
    expect(reply.items).toEqual([]);
  });

  it.each([
    'Mẹ tôi bị dị ứng, tìm chỗ ăn ở Đà Nẵng',
    'Tôi bị dị ứng, quán cà phê nào ở Đà Nẵng?',
    'Tôi không bị dị ứng tôm. Bạn tôi bị dị ứng, tìm chỗ ăn ở Đà Nẵng.',
  ])('asks about an unresolved new allergy even with an existing exclusion: %s', async (query) => {
    const { service } = setup({ intent: 'discover', filters: { region: 'Đà Nẵng' } });
    const reply = await service.search({
      mode: 'natural',
      query,
      confirmedFilters: { excludedAllergens: ['milk'] },
    });
    expect(reply.interpretedFilters.excludedAllergens).toEqual(['milk']);
    expect(reply.blocks).toContainEqual(expect.objectContaining({ field: 'allergen' }));
    expect(reply.items).toEqual([]);
  });

  it.each([
    ['Tôi bị dị ứng với cá, mè và tôm.', ['fish', 'sesame', 'shrimp']],
    ['I have a shrimp allergy.', ['shrimp']],
    ['Tôi không bị dị ứng tôm.', []],
  ])('recognizes explicit allergy clauses: %s', async (query, exclusions) => {
    const { service } = setup({ intent: 'discover', filters: food });
    const reply = await service.search({ mode: 'natural', query });
    expect(reply.requiresClarification).toBe(false);
    expect(reply.interpretedFilters.excludedAllergens).toEqual(exclusions);
  });

  it('accepts an uncommon allergen grounded in the current query', async () => {
    const { service } = setup({
      intent: 'discover',
      filters: { ...food, excludedAllergens: ['buckwheat'] },
    });
    const request = {
      mode: 'natural' as const,
      query: 'I am allergic to shrimp and buckwheat. What local food is available?',
      confirmedFilters: { excludedAllergens: ['milk'] },
    };
    const reply = await service.search(request);
    expect(reply.requiresClarification).toBe(false);
    expect(reply.interpretedFilters.excludedAllergens).toEqual(['milk', 'shrimp', 'buckwheat']);
  });

  it('does not persist a model guess for an unnamed allergy', async () => {
    const { service } = setup({
      intent: 'discover',
      filters: { ...food, excludedAllergens: ['fish'] },
    });
    const reply = await service.search({
      mode: 'natural',
      query: 'Tôi bị dị ứng, tìm quán cà phê.',
    });
    expect(reply.requiresClarification).toBe(true);
    expect(reply.interpretedFilters.excludedAllergens).toEqual([]);
  });

  it('preserves nonempty confirmed filters unless the model explicitly clears them', async () => {
    const { service, interpret } = setup(
      parseInterpretation({
        intent: 'discover',
        filters: {
          placeTypes: [],
          interests: [],
          terms: [],
          excludedAllergens: [],
          requirements: [],
        },
        clearFilters: null,
      }),
    );
    const request = {
      mode: 'natural',
      query: 'Any other options?',
      confirmedFilters: {
        region: 'Đà Nẵng',
        placeTypes: ['museum'],
        interests: ['CULTURE'],
        terms: ['Chăm'],
        excludedAllergens: ['shrimp'],
        requirements: ['step-free'],
      },
    } as const;
    const parsed = parseRequest(request);
    expect((await service.search(parsed)).interpretedFilters).toMatchObject(
      request.confirmedFilters,
    );
    interpret.mockResolvedValue(
      parseInterpretation({
        intent: 'discover',
        filters: { placeTypes: ['cafe'], terms: [] },
        clearFilters: ['terms'],
      }),
    );
    const updated = (await service.search(parsed)).interpretedFilters;
    expect(updated.terms).toBeUndefined();
    expect(updated).toMatchObject({ placeTypes: ['cafe'], excludedAllergens: ['shrimp'] });
  });

  it('uses the parsed anchor on a 503, preserves explicit region precedence, and accepts manual fallback', async () => {
    const { service, interpret } = setup({ intent: 'discover', filters: {} });
    interpret.mockRejectedValue(new Error('unavailable'));
    const controller = new DiscoveryController(service);
    const response = { status: jest.fn() };
    const request = {
      mode: 'natural',
      query: 'Find a museum',
      anchor: 'Đà Nẵng',
      confirmedFilters: { placeTypes: ['museum'] },
    };
    const outage = await controller.search(request, response);
    expect(response.status).toHaveBeenLastCalledWith(503);
    expect(outage.interpretedFilters).toMatchObject({ region: 'Đà Nẵng', placeTypes: ['museum'] });
    const explicit = await controller.search(
      {
        ...request,
        confirmedFilters: { ...request.confirmedFilters, region: 'Hải Phòng' },
      },
      response,
    );
    expect(explicit.interpretedFilters.region).toBe('Hải Phòng');
    response.status.mockClear();
    const manual = await controller.search(
      {
        mode: 'manual',
        confirmedFilters: outage.interpretedFilters,
      },
      response,
    );
    expect(manual.items.map(({ id }) => id)).toEqual(['place-cham-museum']);
    expect(response.status).not.toHaveBeenCalled();
    await expect(controller.search({ mode: 'natural' }, response)).rejects.toMatchObject({
      status: 400,
    });
    expect(interpret).toHaveBeenCalledTimes(2);
  });

  it('does not invent matches for a requested dish in an uncovered area (AC04)', async () => {
    const { service } = setup({ intent: 'discover', filters: { ...food, region: 'Hà Nội' } });
    const reply = await service.search({ mode: 'natural', query: 'Đặc sản Hải Phòng ở Hà Nội' });
    expect(reply.status).toBe('no_matches');
    expect(reply.items).toHaveLength(0);
  });

  it('removes known conflicts from generated Places terms and explains explicit conflicts', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      VIVU_DISCOVERY_GOOGLE_PLACES_KEY: 'mock-key',
    });
    try {
      const { service, providers, interpret } = setup({
        intent: 'discover',
        filters: { region: food.region, cuisineRegion: food.cuisineRegion },
      });
      const request = { mode: 'natural', query: 'Tìm đặc sản Hải Phòng. Tôi dị ứng tôm.' } as const;
      const reply = await service.search(request);
      expect(providers.places).toHaveBeenCalledTimes(2);
      expect(providers.places).toHaveBeenCalledWith(
        'Bánh mì cay Hải Phòng',
        expect.anything(),
        undefined,
      );
      expect(providers.places).not.toHaveBeenCalledWith(
        expect.stringMatching(/bánh đa cua/i),
        expect.anything(),
        undefined,
      );
      expect(reply.items.map(({ id }) => id)).not.toContain('food-banh-da-cua');

      jest.mocked(providers.places).mockClear();
      interpret.mockResolvedValue({
        intent: 'discover',
        firstTool: 'places',
        filters: { region: food.region, terms: ['Quán Bánh Đa Cua'] },
      });
      const explicit = await service.search({
        ...request,
        query: 'Tìm quán bánh đa cua. Tôi dị ứng tôm.',
      });
      expect(explicit).toMatchObject({ status: 'no_matches', items: [] });
      expect(explicit.blocks).toContainEqual(
        expect.objectContaining({ text: expect.stringContaining('conflicts') }),
      );
      expect(providers.places).not.toHaveBeenCalled();
    } finally {
      env.restore();
    }
  });

  it.each([
    ['Danang', 'Đà Nẵng'],
    ['Hanoi', 'Hà Nội'],
    ['Haiphong', 'Hải Phòng'],
    ['Ho Chi Minh City', 'Thành phố Hồ Chí Minh'],
    ['Saigon', 'Thành phố Hồ Chí Minh'],
    ['HCMC', 'Thành phố Hồ Chí Minh'],
    ['QuangNinh', 'Quảng Ninh'],
  ])('matches aliases both ways: %s and %s', (alias, city) => {
    expect(matchesRegion('123, ' + city + ', Vietnam', alias)).toBe(true);
    expect(matchesRegion(alias, city)).toBe(true);
    expect(matchesRegion('Another city, Vietnam', alias)).toBe(false);
    expect(matchesRegion('Street ' + alias + 'land, Another City', city)).toBe(false);
  });

  it('does not interpret a street named after a city as the search area', () => {
    const address = 'Đường Hà Nội, Thủ Đức, Thành phố Hồ Chí Minh';
    expect(matchesRegion(address, 'Hanoi')).toBe(false);
    expect(matchesRegion(address, 'Ho Chi Minh City')).toBe(true);
  });

  it('uses only cited terms from web lookup and excludes known conflicts after expansion', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      OPENAI_API_KEY: 'mock-key',
      VIVU_DISCOVERY_OPENAI_WEB_SEARCH: '1',
      VIVU_DISCOVERY_GOOGLE_PLACES_KEY: 'mock-key',
    });
    const excerpt = 'The food tour includes bánh đa cua and bánh mì cay. ';
    const outputText = (text: string, annotations: unknown[] = []) => ({
      type: 'message',
      content: [{ type: 'output_text', text, annotations }],
    });
    const response = (output: unknown[]) =>
      new Response(JSON.stringify({ status: 'completed', output }));
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        response([
          { type: 'web_search_call' },
          outputText(excerpt + '[1]', [
            {
              type: 'url_citation',
              start_index: excerpt.length,
              end_index: excerpt.length + 3,
              url: 'https://example.org/food-tour',
              title: 'Food tour',
            },
          ]),
        ]),
      )
      .mockResolvedValueOnce(
        response([
          outputText(JSON.stringify({ terms: ['bánh đa cua', 'bánh mì cay', 'invented dish'] })),
        ]),
      );
    try {
      const { service, providers } = setup({
        intent: 'discover',
        firstTool: 'knowledge',
        topic: 'regional food tour',
        filters: { region: 'Hải Phòng' },
      });
      const reply = await service.search({
        mode: 'natural',
        query: 'Find local food in Hải Phòng. I am allergic to shrimp.',
      });
      expect(reply.blocks).toContainEqual(
        expect.objectContaining({
          type: 'sources',
          items: [expect.objectContaining({ url: 'https://example.org/food-tour' })],
        }),
      );
      expect(providers.places).toHaveBeenCalledTimes(1);
      expect(providers.places).toHaveBeenCalledWith(
        'bánh mì cay Hải Phòng',
        expect.anything(),
        undefined,
      );
    } finally {
      fetchMock.mockRestore();
      env.restore();
    }
  });

  it.each(['cafe', 'coffee_shop'])('normalizes multi-type Places with %s', async (providerType) => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      VIVU_DISCOVERY_GOOGLE_PLACES_KEY: 'mock-key',
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            places: [
              {
                id: 'multi',
                displayName: { text: 'Cafe fixture' },
                formattedAddress: '123, Đà Nẵng, Vietnam',
                types: ['restaurant', providerType, 'food'],
              },
              {
                id: 'restaurant',
                displayName: { text: 'Restaurant fixture' },
                formattedAddress: '123, Đà Nẵng, Vietnam',
                types: ['restaurant'],
              },
              {
                id: 'wrong-city',
                displayName: { text: 'Other city' },
                formattedAddress: '123, Hà Nội, Vietnam',
                types: ['cafe'],
              },
            ],
          }),
        ),
    );
    try {
      const service = new DiscoveryService(new DiscoveryProviders());
      const response = await service.search({
        mode: 'manual',
        confirmedFilters: {
          region: 'Danang',
          placeTypes: ['cafe'],
          interests: ['RELAXATION'],
        },
      });
      expect(response.items).toEqual([
        expect.objectContaining({ id: 'google:multi', type: 'cafe' }),
      ]);
      expect(response.items[0]).not.toHaveProperty('providerTypes');
      expect(response.blocks).toContainEqual({
        type: 'places',
        interest: 'RELAXATION',
        ids: ['google:multi'],
      });
      expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
        includedType: 'cafe',
        strictTypeFiltering: false,
      });
    } finally {
      fetchMock.mockRestore();
      env.restore();
    }
  });

  it('rejects model IDs, planning instructions, unknown filter types and nonpositive budgets (AC05)', () => {
    expect(() =>
      parseInterpretation({ intent: 'discover', filters: {}, recordIds: ['fake'] }),
    ).toThrow();
    expect(() =>
      parseInterpretation({ intent: 'discover', filters: { placeTypes: ['made_up'] } }),
    ).toThrow();
    expect(() =>
      parseInterpretation({ intent: 'discover', filters: {}, tool: 'save_trip' }),
    ).toThrow();
    expect(() => parseRequest({ mode: 'manual', confirmedFilters: { priceLimit: -10 } })).toThrow();
  });

  it('returns manual filters during an outage and searches without a model call (AC06)', async () => {
    const { service, interpret } = setup({ intent: 'discover', filters: {} });
    interpret.mockRejectedValue(new Error('unavailable'));
    const reply = await service.search({
      mode: 'natural',
      query: 'Find a museum',
      anchor: 'Đà Nẵng',
      confirmedFilters: { placeTypes: ['museum'] },
    });
    expect(reply.status).toBe('unavailable');
    expect(reply.interpretedFilters).toMatchObject({ region: 'Đà Nẵng', placeTypes: ['museum'] });
    const manual = await service.search({
      mode: 'manual',
      confirmedFilters: reply.interpretedFilters,
    });
    expect(manual.items.map((item) => item.id)).toEqual(['place-cham-museum']);
    expect(interpret).toHaveBeenCalledTimes(1);
  });

  it('uses interests to group supported candidates and retains explicit type limits (AC07)', async () => {
    const { service } = setup({
      intent: 'discover',
      filters: { interests: ['CULTURE', 'SCENERY'] },
    });
    const reply = await service.search({
      mode: 'natural',
      query: 'Văn hóa và chụp ảnh',
      anchor: 'Đà Nẵng',
    });
    expect(reply.requiresClarification).toBe(false);
    expect(reply.blocks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'places',
          interest: 'CULTURE',
          ids: expect.arrayContaining(['place-cham-museum']),
        }),
        expect.objectContaining({
          type: 'places',
          interest: 'SCENERY',
          ids: expect.arrayContaining(['place-my-khe']),
        }),
      ]),
    );
    expect(reply.items.find((item) => item.id === 'place-cham-museum')?.mapsUrl).toMatch(
      /^https:\/\/www\.google\.com\/maps\/search/,
    );
    const exact = await service.search({
      mode: 'manual',
      anchor: 'Đà Nẵng',
      confirmedFilters: { placeTypes: ['cafe'] },
    });
    expect(exact.items).toEqual([]);
  });

  it('can do knowledge only and keep source links (AC08)', async () => {
    const { service, providers } = setup({
      intent: 'knowledge',
      topic: 'What is Cham sculpture?',
      filters: {},
    });
    jest.spyOn(providers, 'knowledge').mockResolvedValue([
      {
        sourceId: 'museum',
        url: 'https://example.com/info',
        title: 'Museum',
        excerpt: 'Information about the museum.',
      },
    ]);
    const answer = jest.spyOn(providers, 'answer');
    const places = jest.spyOn(providers, 'places');
    const reply = await service.search({ mode: 'natural', query: 'What is Cham sculpture?' });
    expect(reply.status).toBe('information');
    expect(reply.blocks[0]).toMatchObject({
      type: 'sources',
      items: [expect.objectContaining({ sourceId: 'museum' })],
    });
    expect(answer).not.toHaveBeenCalled();
    expect(places).not.toHaveBeenCalled();
  });

  it('answers general travel questions directly when web lookup is unavailable', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      VIVU_DISCOVERY_OPENAI_WEB_SEARCH: '0',
    });
    try {
      const { service, providers } = setup({
        intent: 'knowledge',
        topic: 'Best time to visit Da Nang',
        filters: { region: 'Đà Nẵng' },
      });
      const answer = jest
        .spyOn(providers, 'answer')
        .mockResolvedValue(
          'Dry season from February to August is usually best for Da Nang beaches.',
        );
      const places = jest.spyOn(providers, 'places');
      const reply = await service.search({
        mode: 'natural',
        query: 'Best time to visit Da Nang?',
      });
      expect(answer).toHaveBeenCalledWith('Best time to visit Da Nang?', 'Đà Nẵng');
      expect(places).not.toHaveBeenCalled();
      expect(reply).toMatchObject({
        status: 'information',
        items: [],
        warnings: [
          'Some public information could not be retrieved or used for place search.',
          'General travel guidance without a live verified source; confirm time-sensitive details like hours, weather, and prices locally.',
        ],
        blocks: [
          {
            type: 'answer',
            text: 'Dry season from February to August is usually best for Da Nang beaches.',
          },
        ],
      });
    } finally {
      env.restore();
    }
  });

  it('does not call direct answer fallback for allergy or PII/URL/phone queries', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      VIVU_DISCOVERY_OPENAI_WEB_SEARCH: '0',
    });
    try {
      for (const query of [
        'Is banh xeo safe for peanut allergy?',
        'Email me tips at traveler@example.com',
        'Call +842363888999 for weather updates',
      ]) {
        const { service, providers } = setup({
          intent: 'knowledge',
          topic: query,
          filters: { region: 'Đà Nẵng' },
        });
        const answer = jest.spyOn(providers, 'answer');
        const reply = await service.search({ mode: 'natural', query });
        expect(answer).not.toHaveBeenCalled();
        expect(reply.status).toBe('no_matches');
        expect(reply.blocks).toContainEqual({
          type: 'notice',
          text: 'No source excerpt for this question could be verified.',
        });
      }
    } finally {
      env.restore();
    }
  });

  it.each([
    ['Is Cham Museum open tomorrow?', undefined],
    ['Best time to visit? What are the opening hours?', undefined],
    ['Best time to visit? Contact 090 123 4567', undefined],
    ['Best time to visit? https://example.org', undefined],
    ['What should I pack?', 'I am allergic to milk'],
  ])(
    'blocks unverified fallback for sensitive or live requests: %s',
    async (query, previousQuery) => {
      const { service, providers } = setup({
        intent: 'knowledge',
        topic: 'Travel tips',
        filters: {},
      });
      jest.spyOn(providers, 'knowledge').mockRejectedValue(new Error('offline'));
      const answer = jest.spyOn(providers, 'answer').mockResolvedValue('not verified');
      const reply = await service.search({ mode: 'natural', query, previousQuery });
      expect(answer).not.toHaveBeenCalled();
      expect(reply.status).toBe('unavailable');
      expect(reply.warnings).toContain(
        'Some public information could not be retrieved or used for place search.',
      );
    },
  );

  it('falls back to a notice when both web lookup and direct answer fail', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      VIVU_DISCOVERY_OPENAI_WEB_SEARCH: '0',
    });
    try {
      const { service, providers } = setup({
        intent: 'knowledge',
        topic: 'Packing for Da Nang',
        filters: { region: 'Đà Nẵng' },
      });
      jest.spyOn(providers, 'answer').mockRejectedValue(new Error('OpenAI is unavailable'));
      const reply = await service.search({
        mode: 'natural',
        query: 'What should I pack for Da Nang?',
      });
      expect(reply.status).toBe('unavailable');
      expect(reply.items).toEqual([]);
      expect(reply.blocks).toContainEqual({
        type: 'notice',
        text: 'No source excerpt for this question could be verified.',
      });
      expect(reply.warnings).toEqual([
        'Some public information could not be retrieved or used for place search.',
      ]);
    } finally {
      env.restore();
    }
  });

  it('honors tool order and conditionally searches public knowledge after zero eligible candidates (AC08)', async () => {
    const previous = process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY;
    process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY = 'mock-key';
    try {
      const { service, providers, interpret } = setup({
        intent: 'discover',
        filters: { region: 'Huế', cuisineRegion: 'Huế', interests: ['FOOD'] },
        firstTool: 'knowledge',
        topic: 'Đặc sản Huế',
        lookupWhen: 'always',
      });
      const calls: string[] = [];
      jest.spyOn(providers, 'knowledge').mockImplementation(async () => {
        calls.push('web');
        return [
          {
            url: 'https://example.com/guide',
            sourceId: 'guide',
            title: 'Guide',
            excerpt: 'Bún bò Huế',
          },
        ];
      });
      jest.spyOn(providers, 'expandTerms').mockImplementation(async () => {
        calls.push('expand');
        return ['Bún bò'];
      });
      jest.spyOn(providers, 'places').mockImplementation(async () => {
        calls.push('places');
        return [];
      });

      await service.search({ mode: 'natural', query: 'Tìm đặc sản Huế' });
      expect(calls).toEqual(['web', 'expand', 'places']);

      calls.length = 0;
      interpret.mockResolvedValue({
        intent: 'discover',
        filters: { region: 'Huế', terms: ['Bún bò'] },
        firstTool: 'places',
        topic: 'Bún bò Huế',
        lookupWhen: 'if_empty',
      });
      await service.search({ mode: 'natural', query: 'Tìm bún bò ở Huế' });
      expect(calls).toEqual(['places', 'web']);
    } finally {
      if (previous === undefined) delete process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY;
      else process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY = previous;
    }
  });

  it('merges shared eligible PostgreSQL catalog records and deduplicates identical places across catalog and live providers', async () => {
    const providers = new DiscoveryProviders();
    jest.spyOn(providers, 'interpret').mockResolvedValue({
      intent: 'discover',
      filters: { region: 'Đà Nẵng' },
    });
    jest.spyOn(providers, 'places').mockResolvedValue([
      {
        id: 'google:dup-cham',
        kind: 'DESTINATION',
        name: 'Bảo tàng Điêu khắc Chăm',
        region: 'Đà Nẵng',
        provider: 'GOOGLE',
        evidence: [
          { sourceId: 'google', title: 'Google Maps', url: 'https://maps.google.com/?q=1' },
        ],
      },
    ]);
    const previous = process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY;
    process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY = 'mock-key';
    const fakeCatalog = {
      listEligibleForSearch: async () => [
        {
          id: 'c33a0000-0000-4000-8000-000000000002',
          kind: 'DESTINATION' as const,
          name: 'Bảo tàng Mỹ thuật Đà Nẵng',
          region: 'Đà Nẵng',
          address: '78 Lê Duẩn, Đà Nẵng',
          point: { lat: 16.0711, lng: 108.2177 },
          priceVnd: 20000,
          evidence: [
            {
              sourceId: 'curated:da-nang-fine-arts-museum',
              title: 'Official catalog source',
              url: 'https://danangfantasticity.com/museum',
            },
          ],
          ingredientKnowledge: 'UNKNOWN' as const,
          crossContactKnowledge: 'UNKNOWN' as const,
        },
      ],
    };
    try {
      const service = new DiscoveryService(providers, fakeCatalog as never);
      const reply = await service.search({ mode: 'natural', query: 'Find places in Đà Nẵng' });
      expect(reply.items.map((item) => item.id)).toContain('c33a0000-0000-4000-8000-000000000002');
      // Identical normalized name+region ("Bảo tàng Điêu khắc Chăm" + "Đà Nẵng") is deduplicated.
      expect(reply.items.filter((item) => item.name === 'Bảo tàng Điêu khắc Chăm')).toHaveLength(1);
    } finally {
      if (previous === undefined) delete process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY;
      else process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY = previous;
    }
  });
});

describe('OpenAI adapter', () => {
  it('uses server bearer authentication and a strict tool-routing schema', async () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'mock-key';
    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'completed',
          output: [
            {
              type: 'message',
              content: [
                {
                  type: 'output_text',
                  text: JSON.stringify({ intent: 'discover', filters: food }),
                },
              ],
            },
          ],
        }),
      ),
    );
    try {
      const input = { mode: 'natural', query: 'Đặc sản Hải Phòng' } as const;
      expect(await new DiscoveryProviders().interpret(input)).toMatchObject({
        intent: 'discover',
        filters: food,
      });
      expect(spy).toHaveBeenCalledTimes(1);
      const [url, init] = spy.mock.calls[0];
      expect(url).toBe('https://api.openai.com/v1/responses');
      expect(init?.headers).toMatchObject({ Authorization: 'Bearer mock-key' });
      expect(JSON.parse(String(init?.body))).toMatchObject({
        store: false,
        text: {
          format: {
            type: 'json_schema',
            strict: true,
            schema: {
              properties: {
                firstTool: { enum: ['knowledge', 'places', null] },
                lookupWhen: { enum: ['always', 'if_empty', null] },
              },
            },
          },
        },
        input: JSON.stringify(input),
      });
    } finally {
      spy.mockRestore();
      if (previous === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previous;
    }
  });

  it('sends plain-text Q&A requests with store disabled', async () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'mock-key';
    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'completed',
          output: [
            {
              type: 'message',
              content: [{ type: 'output_text', text: 'Bring light rain gear in October.' }],
            },
          ],
        }),
      ),
    );
    try {
      expect(await new DiscoveryProviders().answer('What should I pack?', 'Đà Nẵng')).toBe(
        'Bring light rain gear in October.',
      );
      expect(spy).toHaveBeenCalledTimes(1);
      const [url, init] = spy.mock.calls[0];
      expect(url).toBe('https://api.openai.com/v1/responses');
      expect(init?.headers).toMatchObject({ Authorization: 'Bearer mock-key' });
      expect(JSON.parse(String(init?.body))).toMatchObject({
        store: false,
        max_output_tokens: 450,
        input: JSON.stringify({ query: 'What should I pack?', region: 'Đà Nẵng' }),
      });
    } finally {
      spy.mockRestore();
      if (previous === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previous;
    }
  });
});
