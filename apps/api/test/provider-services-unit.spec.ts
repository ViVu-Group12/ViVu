import 'reflect-metadata';
import { describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ConflictException, HttpException } from '@nestjs/common';
import { SessionGuard } from '../src/auth.js';
import { MapsRequestGuard } from '../src/maps/maps-request.guard.js';
import { MapsService } from '../src/maps/maps.service.js';
import { ProviderServicesController } from '../src/providers/provider-services.controller.js';
import { ProviderServicesService } from '../src/providers/provider-services.service.js';

const profileRow = {
  id: '11111111-1111-4111-8111-111111111111',
  ownerUserId: '22222222-2222-4222-8222-222222222222',
  businessName: 'Lotus Dining',
  address: '10 Bach Dang',
  contactEmail: 'owner@example.com',
  websiteUrl: null,
  phone: null,
  photoUrls: [] as string[],
  status: 'APPROVED' as const,
  version: 1,
  lastDecisionReason: null,
  updatedAt: '2026-12-20T00:00:00.000Z',
};

function makeListing(overrides: Record<string, unknown> = {}) {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    providerProfileId: profileRow.id,
    discoveryRecordId: '44444444-4444-4444-8444-444444444444',
    name: 'Bep Nha',
    kind: 'RESTAURANT' as const,
    region: 'Da Nang',
    address: '99 New Address',
    description: 'Regional Vietnamese noodles',
    websiteUrl: 'https://bepnha.example.com',
    phone: '+842363000111',
    menuItems: [{ name: 'Cao Lau', priceVnd: 55000 }],
    indicativeNightlyPriceVnd: null,
    photoUrls: [] as string[],
    status: 'DRAFT' as const,
    visibility: 'VISIBLE' as const,
    version: 2,
    lastDecisionReason: null as string | null,
    goongMatchChoice: 'UNDECIDED' as const,
    linkedGoongPlaceId: null as string | null,
    updatedAt: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

function makeMockDb(
  listingRow: ReturnType<typeof makeListing>,
  discoveryProviderId = 'curated:goong-1',
) {
  const updates: Array<Record<string, unknown>> = [];
  let selectCall = 0;
  const tx = {
    execute: jest.fn(async () => undefined),
    select: () => ({
      from: () => ({
        where: () => {
          selectCall++;
          const rows =
            selectCall === 1
              ? [profileRow]
              : selectCall === 2
                ? [listingRow]
                : [{ providerId: discoveryProviderId }];
          const promise = Promise.resolve(rows) as Promise<unknown[]> & {
            for: () => Promise<unknown[]>;
          };
          promise.for = () => Promise.resolve(rows);
          return promise;
        },
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        updates.push(values);
        return {
          where: () => {
            const merged = {
              ...listingRow,
              ...values,
              version: typeof values.version === 'number' ? values.version : listingRow.version + 1,
              updatedAt: '2026-12-28T00:00:00.000Z',
            };
            const promise = Promise.resolve([merged]) as Promise<unknown[]> & {
              returning: () => Promise<unknown[]>;
            };
            promise.returning = () => Promise.resolve([merged]);
            return promise;
          },
        };
      },
    }),
  };
  return {
    updates,
    db: {
      ormTransaction: async <T>(fn: (arg: unknown) => Promise<T>) => fn(tx),
    } as never,
  };
}

describe('ProviderServicesController & ProviderServicesService unit invariants', () => {
  it('protects controller with SessionGuard and placeCandidates with MapsRequestGuard', () => {
    const controllerGuards = Reflect.getMetadata('__guards__', ProviderServicesController) ?? [];
    const lookupGuards =
      Reflect.getMetadata('__guards__', ProviderServicesController.prototype.placeCandidates) ?? [];
    expect(controllerGuards).toContain(SessionGuard);
    expect(lookupGuards).toContain(MapsRequestGuard);
  });

  it('rejects submit() with 400 PLACE_MATCH_REQUIRED when goongMatchChoice is UNDECIDED without mutating state', async () => {
    const { db, updates } = makeMockDb(
      makeListing({ status: 'DRAFT', version: 2, goongMatchChoice: 'UNDECIDED' }),
    );
    const service = new ProviderServicesService(db);
    await expect(
      service.submit(profileRow.ownerUserId, '33333333-3333-4333-8333-333333333333', 2),
    ).rejects.toThrow(BadRequestException);
    expect(updates).toHaveLength(0);
  });

  it('treats PENDING retry with pre-submit expectedVersion (v-1) and current version (v) as idempotent without writes, rejecting older versions with 409', async () => {
    const row = makeListing({ status: 'PENDING', version: 3, goongMatchChoice: 'NEW_PLACE' });
    for (const expectedVersion of [2, 3]) {
      const { db, updates } = makeMockDb(row);
      const service = new ProviderServicesService(db);
      const result = await service.submit(profileRow.ownerUserId, row.id, expectedVersion);
      expect(result).toMatchObject({ status: 'PENDING', version: 3 });
      expect(updates).toHaveLength(0);
    }
    const { db, updates } = makeMockDb(row);
    const service = new ProviderServicesService(db);
    await expect(service.submit(profileRow.ownerUserId, row.id, 1)).rejects.toThrow(
      ConflictException,
    );
    expect(updates).toHaveLength(0);
  });

  it('clears lastDecisionReason when editing a REJECTED listing back to DRAFT', async () => {
    const row = makeListing({
      status: 'REJECTED',
      version: 4,
      lastDecisionReason: 'Upload clearer address landmark',
      goongMatchChoice: 'NEW_PLACE',
    });
    const { db, updates } = makeMockDb(row);
    const service = new ProviderServicesService(db);
    const updated = await service.update(profileRow.ownerUserId, row.id, {
      expectedVersion: 4,
      name: 'Bep Nha Fixed',
      kind: 'RESTAURANT',
      region: 'Da Nang',
      address: row.address,
      description: 'Updated description',
      websiteUrl: 'https://bepnha.example.com',
      phone: '+842363000111',
      menuItems: [{ name: 'Cao Lau', priceVnd: 55000 }],
      photoUrls: [],
    });
    expect(updates[0]).toMatchObject({ status: 'DRAFT', lastDecisionReason: null });
    expect(updated.lastDecisionReason).toBeNull();
  });

  it('detaches linked Goong discoveryRecordId when archiving an APPROVED listing', async () => {
    const row = makeListing({ status: 'APPROVED', version: 3, goongMatchChoice: 'LINK_GOONG' });
    const { db, updates } = makeMockDb(row, 'curated:goong-1');
    const service = new ProviderServicesService(db);
    const archived = await service.archive(profileRow.ownerUserId, row.id, 3);
    expect(updates[0]).toMatchObject({ status: 'ARCHIVED', discoveryRecordId: null });
    expect(archived.discoveryRecordId).toBeNull();
  });

  it('sanitizes control characters before MapsService.search() and preserves HTTP 429 rate-limit responses', async () => {
    const search = jest.fn(async () => ({ items: [] }));
    const maps = { search, detail: jest.fn() } as unknown as MapsService;
    const row = makeListing({ name: 'Cafe\nHanoi\tOld', address: '12\r\nLe Loi' });
    const { db } = makeMockDb(row);
    const service = new ProviderServicesService(db, maps, undefined);
    const result = await service.lookupPlaceCandidates(profileRow.ownerUserId, row.id);
    expect(result.candidates).toEqual([]);
    // Provider confirmation must use live Goong identities, never independent ViVu pins.
    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'Cafe Hanoi Old 12 Le Loi' }),
      true,
    );

    const rateLimitedMaps = {
      search: jest.fn(async () => {
        throw new HttpException({ code: 'GOONG_RATE_LIMIT', message: 'Busy' }, 429);
      }),
      detail: jest.fn(),
    } as unknown as MapsService;
    const { db: db2 } = makeMockDb(row);
    const service2 = new ProviderServicesService(db2, rateLimitedMaps, undefined);
    await expect(
      service2.lookupPlaceCandidates(profileRow.ownerUserId, row.id),
    ).rejects.toMatchObject({ status: 429 });
  });

  it('validates goongPlaceId format and keeps identical place-match confirmation a no-op', async () => {
    const row = makeListing({
      status: 'APPROVED',
      version: 3,
      goongMatchChoice: 'LINK_GOONG',
      linkedGoongPlaceId: 'goong-place-1',
    });
    const { db, updates } = makeMockDb(row);
    const service = new ProviderServicesService(db);
    const same = await service.confirmPlaceMatch(profileRow.ownerUserId, row.id, {
      expectedVersion: 3,
      choice: 'LINK_GOONG',
      goongPlaceId: 'goong-place-1',
    });
    expect(same.listing).toMatchObject({ status: 'APPROVED', version: 3 });
    expect(updates).toHaveLength(0);

    await expect(
      service.confirmPlaceMatch(profileRow.ownerUserId, row.id, {
        expectedVersion: 3,
        choice: 'LINK_GOONG',
        goongPlaceId: 'bad id\nwith newline',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(updates).toHaveLength(0);
  });
});
