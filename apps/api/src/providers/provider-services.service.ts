import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { Database } from '../database.js';
import type { OrmTransaction } from '../database.js';
import {
  discoveryRecords,
  providerProfiles,
  serviceListings,
  type ListingMenuItem,
} from '../db/index.js';
import { safePhone, safeWebsite, toIsoTimestamp } from '../discovery/discovery-validation.js';
import { MapsService } from '../maps/maps.service.js';
import { PlaceMatchDto, ServiceDraftDto, ServiceEditDto } from './dto.js';

export const PLACE_MATCH_LOOKUP = Symbol('PLACE_MATCH_LOOKUP');

export type PlaceCandidate = {
  placeId: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
};

export interface PlaceMatchLookup {
  searchCandidates(input: {
    name: string;
    address: string;
    region: string;
  }): Promise<PlaceCandidate[]>;
}

const REGION_COORDS: Array<{ match: RegExp; lat: string; lng: string }> = [
  { match: /ha noi|hanoi/i, lat: '21.0285', lng: '105.8542' },
  { match: /da nang|danang/i, lat: '16.0544', lng: '108.2022' },
  { match: /hoi an|hoian|quang nam/i, lat: '15.8801', lng: '108.3380' },
  { match: /ho chi minh|saigon|hcm/i, lat: '10.8231', lng: '106.6297' },
  { match: /hue/i, lat: '16.4637', lng: '107.5909' },
  { match: /ha long|quang ninh/i, lat: '20.9599', lng: '107.0425' },
];

function coordsForRegion(region: string): { lat: string; lng: string } {
  const found = REGION_COORDS.find((item) => item.match.test(region));
  return found ? { lat: found.lat, lng: found.lng } : { lat: '16.0544', lng: '108.2022' };
}

function sanitizePlaceQuery(input: string): string {
  return [...input]
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code === 127 ? ' ' : ch;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function validGoongPlaceId(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= 512 &&
    [...value].every((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x21 && code <= 0x7e;
    })
  );
}

function validateHttpsPhotoUrls(urls: readonly string[] | undefined): string[] {
  if (!urls || urls.length === 0) return [];
  const clean: string[] = [];
  for (const raw of urls) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    const checked = safeWebsite(trimmed);
    if (!checked || !checked.startsWith('https://')) {
      throw new BadRequestException({
        code: 'INVALID_PHOTO_URL',
        message: 'Photo links must be valid public HTTPS URLs.',
      });
    }
    clean.push(checked);
  }
  return clean;
}

function validateContacts(
  websiteInput: string | null | undefined,
  phoneInput: string | null | undefined,
  requireAtLeastOne: boolean,
) {
  let websiteUrl: string | null = null;
  if (websiteInput !== undefined && websiteInput !== null && websiteInput.trim() !== '') {
    websiteUrl = safeWebsite(websiteInput.trim());
    if (!websiteUrl) {
      throw new BadRequestException({
        code: 'INVALID_WEBSITE_URL',
        message: 'Website must be a valid public HTTP(S) URL.',
      });
    }
  }

  let phone: string | null = null;
  if (phoneInput !== undefined && phoneInput !== null && phoneInput.trim() !== '') {
    phone = safePhone(phoneInput.trim());
    if (!phone) {
      throw new BadRequestException({
        code: 'INVALID_PHONE_NUMBER',
        message: 'Provide a valid international telephone number.',
      });
    }
  }

  if (requireAtLeastOne && !websiteUrl && !phone) {
    throw new BadRequestException({
      code: 'CONTACT_REQUIRED',
      message: 'Provide at least one valid website or phone contact before submitting.',
    });
  }
  return { websiteUrl, phone };
}

function validateCategoryPricing(
  kind: 'RESTAURANT' | 'HOTEL',
  rawMenuItems: readonly { name: string; priceVnd: number }[] | undefined,
  rawNightlyPrice: number | null | undefined,
  forSubmission: boolean,
): { menuItems: ListingMenuItem[] | null; indicativeNightlyPriceVnd: number | null } {
  if (kind === 'RESTAURANT') {
    if (rawNightlyPrice !== undefined && rawNightlyPrice !== null) {
      throw new BadRequestException({
        code: 'INVALID_CATEGORY_PRICING',
        message: 'Restaurants use menuItems instead of indicativeNightlyPriceVnd.',
      });
    }
    const items: ListingMenuItem[] = (rawMenuItems ?? []).map((item) => {
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (!name || !Number.isInteger(item.priceVnd) || item.priceVnd < 0) {
        throw new BadRequestException({
          code: 'INVALID_MENU_ITEM',
          message: 'Each menu item requires a non-blank name and non-negative integer VND price.',
        });
      }
      return { name, priceVnd: item.priceVnd };
    });
    if (forSubmission && items.length === 0) {
      throw new BadRequestException({
        code: 'MENU_ITEMS_REQUIRED',
        message: 'Restaurants require at least one priced menu item before submitting for review.',
      });
    }
    return { menuItems: items, indicativeNightlyPriceVnd: null };
  }

  if (rawMenuItems && rawMenuItems.length > 0) {
    throw new BadRequestException({
      code: 'INVALID_CATEGORY_PRICING',
      message: 'Hotels use indicativeNightlyPriceVnd instead of restaurant menu items.',
    });
  }
  const nightly =
    rawNightlyPrice === undefined || rawNightlyPrice === null ? null : rawNightlyPrice;
  if (nightly !== null && (!Number.isInteger(nightly) || nightly < 0)) {
    throw new BadRequestException({
      code: 'INVALID_NIGHTLY_PRICE',
      message: 'Hotel indicativeNightlyPriceVnd must be a non-negative integer VND amount.',
    });
  }
  if (forSubmission && nightly === null) {
    throw new BadRequestException({
      code: 'NIGHTLY_PRICE_REQUIRED',
      message: 'Hotels require an indicative VND nightly price before submitting for review.',
    });
  }
  return { menuItems: null, indicativeNightlyPriceVnd: nightly };
}

function toServiceListing(row: typeof serviceListings.$inferSelect) {
  return {
    id: row.id,
    providerProfileId: row.providerProfileId,
    discoveryRecordId: row.discoveryRecordId ?? null,
    name: row.name,
    kind: row.kind,
    region: row.region,
    address: row.address,
    description: row.description,
    websiteUrl: row.websiteUrl ?? null,
    phone: row.phone ?? null,
    status: row.status,
    visibility: row.visibility,
    version: row.version,
    lastDecisionReason: row.lastDecisionReason ?? null,
    goongMatchChoice: row.goongMatchChoice,
    linkedGoongPlaceId: row.linkedGoongPlaceId ?? null,
    updatedAt: toIsoTimestamp(row.updatedAt) ?? new Date().toISOString(),
    ...(row.kind === 'RESTAURANT' ? { menuItems: row.menuItems ?? [] } : {}),
    ...(row.kind === 'HOTEL' && row.indicativeNightlyPriceVnd !== null
      ? { indicativeNightlyPriceVnd: row.indicativeNightlyPriceVnd }
      : {}),
    photoUrls: row.photoUrls ?? [],
  };
}

@Injectable()
export class ProviderServicesService {
  constructor(
    private readonly db: Database,
    @Optional() private readonly maps?: MapsService,
    @Optional() @Inject(PLACE_MATCH_LOOKUP) private readonly lookup?: PlaceMatchLookup,
  ) {}

  private async lockOwnedProfile(tx: OrmTransaction, userId: string, lock = true) {
    const query = tx
      .select()
      .from(providerProfiles)
      .where(eq(providerProfiles.ownerUserId, userId));
    const [profile] = await (lock ? query.for('update') : query);
    if (!profile) {
      throw new NotFoundException({
        code: 'PROVIDER_PROFILE_NOT_FOUND',
        message: 'Create a Provider profile before managing service listings.',
      });
    }
    return profile;
  }

  private async lockOwnedListing(
    tx: OrmTransaction,
    userId: string,
    serviceId: string,
    lock = true,
  ) {
    // Lock parent profile before child listing consistently across all write flows.
    const profileQuery = tx
      .select()
      .from(providerProfiles)
      .where(eq(providerProfiles.ownerUserId, userId));
    const [profile] = await (lock ? profileQuery.for('update') : profileQuery);
    if (!profile) throw new NotFoundException('Service listing not found');

    const listingQuery = tx
      .select()
      .from(serviceListings)
      .where(
        and(eq(serviceListings.id, serviceId), eq(serviceListings.providerProfileId, profile.id)),
      );
    const [listing] = await (lock ? listingQuery.for('update') : listingQuery);
    if (!listing) throw new NotFoundException('Service listing not found');
    return { profile, listing };
  }

  private async clearLinkedGoongRecordIdIfNeeded(
    tx: OrmTransaction,
    discoveryRecordId: string | null,
  ): Promise<boolean> {
    if (!discoveryRecordId) return false;
    const [existing] = await tx
      .select({ providerId: discoveryRecords.providerId })
      .from(discoveryRecords)
      .where(eq(discoveryRecords.id, discoveryRecordId));
    // Curated/Goong rows do not belong permanently to a detached listing; clear link so re-approval cannot overwrite them.
    return !!existing && !existing.providerId.startsWith('provider:');
  }

  private async withdrawProviderCatalogRecord(
    tx: OrmTransaction,
    discoveryRecordId: string | null,
  ) {
    if (!discoveryRecordId) return;
    // Withdraw only provider-created records; curated/Goong records stay active under base ID.
    await tx
      .update(discoveryRecords)
      .set({ eligible: false })
      .where(
        and(
          eq(discoveryRecords.id, discoveryRecordId),
          sql`${discoveryRecords.providerId} like 'provider:%'`,
        ),
      );
  }

  async list(userId: string, page = 1, pageSize = 20) {
    const offset = (page - 1) * pageSize;
    return this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      const [profile] = await tx
        .select({ id: providerProfiles.id })
        .from(providerProfiles)
        .where(eq(providerProfiles.ownerUserId, userId));
      if (!profile) return { items: [], page, total: 0 };

      const [{ total }] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(serviceListings)
        .where(eq(serviceListings.providerProfileId, profile.id));

      const rows = await tx
        .select()
        .from(serviceListings)
        .where(eq(serviceListings.providerProfileId, profile.id))
        .orderBy(desc(serviceListings.updatedAt), serviceListings.id)
        .limit(pageSize)
        .offset(offset);

      return { items: rows.map(toServiceListing), page, total: total ?? 0 };
    });
  }

  async get(userId: string, serviceId: string) {
    return this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      const { listing } = await this.lockOwnedListing(tx, userId, serviceId, false);
      return toServiceListing(listing);
    });
  }

  async create(userId: string, dto: ServiceDraftDto) {
    const contacts = validateContacts(dto.websiteUrl, dto.phone, false);
    const pricing = validateCategoryPricing(
      dto.kind,
      dto.menuItems,
      dto.indicativeNightlyPriceVnd,
      false,
    );
    const photoUrls = validateHttpsPhotoUrls(dto.photoUrls);

    return this.db.ormTransaction(async (tx) => {
      const profile = await this.lockOwnedProfile(tx, userId, true);
      const [created] = await tx
        .insert(serviceListings)
        .values({
          providerProfileId: profile.id,
          name: dto.name.trim(),
          kind: dto.kind,
          region: dto.region.trim(),
          address: dto.address.trim(),
          description: dto.description.trim(),
          websiteUrl: contacts.websiteUrl,
          phone: contacts.phone,
          menuItems: pricing.menuItems,
          indicativeNightlyPriceVnd: pricing.indicativeNightlyPriceVnd,
          photoUrls,
          status: 'DRAFT',
          visibility: 'VISIBLE',
          version: 1,
        })
        .returning();
      return toServiceListing(created);
    });
  }

  async update(userId: string, serviceId: string, dto: ServiceEditDto) {
    const contacts = validateContacts(dto.websiteUrl, dto.phone, false);
    const pricing = validateCategoryPricing(
      dto.kind,
      dto.menuItems,
      dto.indicativeNightlyPriceVnd,
      false,
    );
    const photoUrls = validateHttpsPhotoUrls(dto.photoUrls);
    const nextAddress = dto.address.trim();

    return this.db.ormTransaction(async (tx) => {
      const { listing } = await this.lockOwnedListing(tx, userId, serviceId, true);
      if (listing.status === 'ARCHIVED') {
        throw new ConflictException({
          code: 'ARCHIVED_SERVICE_LISTING',
          message: 'Archived service listings cannot be edited.',
        });
      }
      if (listing.version !== dto.expectedVersion) {
        throw new ConflictException({
          code: 'STALE_SERVICE_VERSION',
          message: 'This listing has changed. Reload before editing.',
        });
      }

      const addressChanged = nextAddress !== listing.address;
      const shouldDetachLinkedRecord =
        addressChanged &&
        (await this.clearLinkedGoongRecordIdIfNeeded(tx, listing.discoveryRecordId));
      const [updated] = await tx
        .update(serviceListings)
        .set({
          name: dto.name.trim(),
          kind: dto.kind,
          region: dto.region.trim(),
          address: nextAddress,
          description: dto.description.trim(),
          websiteUrl: contacts.websiteUrl,
          phone: contacts.phone,
          menuItems: pricing.menuItems,
          indicativeNightlyPriceVnd: pricing.indicativeNightlyPriceVnd,
          photoUrls,
          status: 'DRAFT',
          lastDecisionReason: null,
          version: sql`${serviceListings.version} + 1`,
          ...(addressChanged
            ? {
                goongMatchChoice: 'UNDECIDED',
                linkedGoongPlaceId: null,
                ...(shouldDetachLinkedRecord ? { discoveryRecordId: null } : {}),
              }
            : {}),
          updatedAt: sql`now()`,
        })
        .where(eq(serviceListings.id, listing.id))
        .returning();

      await this.withdrawProviderCatalogRecord(tx, listing.discoveryRecordId);
      return toServiceListing(updated);
    });
  }

  async submit(userId: string, serviceId: string, expectedVersion: number) {
    return this.db.ormTransaction(async (tx) => {
      const { listing } = await this.lockOwnedListing(tx, userId, serviceId, true);
      if (
        listing.status === 'PENDING' &&
        (expectedVersion === listing.version || expectedVersion === listing.version - 1)
      ) {
        return toServiceListing(listing);
      }
      if (listing.version !== expectedVersion) {
        throw new ConflictException({
          code: 'STALE_SERVICE_VERSION',
          message: 'This listing has changed. Reload before submitting.',
        });
      }
      if (listing.status !== 'DRAFT') {
        throw new ConflictException({
          code: 'INVALID_SERVICE_TRANSITION',
          message: 'Edit your listing back to a draft before submitting for review.',
        });
      }

      if (!listing.address.trim() || !listing.region.trim() || !listing.description.trim()) {
        throw new BadRequestException({
          code: 'INCOMPLETE_SERVICE_LISTING',
          message: 'Complete name, region, address, and description before submitting.',
        });
      }
      if (listing.goongMatchChoice === 'UNDECIDED') {
        throw new BadRequestException({
          code: 'PLACE_MATCH_REQUIRED',
          message:
            'Confirm a matching Goong place or save as a new place before submitting for review.',
        });
      }
      validateContacts(listing.websiteUrl, listing.phone, true);
      validateCategoryPricing(
        listing.kind,
        listing.menuItems ?? undefined,
        listing.indicativeNightlyPriceVnd,
        true,
      );
      validateHttpsPhotoUrls(listing.photoUrls);

      const [submitted] = await tx
        .update(serviceListings)
        .set({
          status: 'PENDING',
          version: sql`${serviceListings.version} + 1`,
          updatedAt: sql`now()`,
        })
        .where(eq(serviceListings.id, listing.id))
        .returning();
      return toServiceListing(submitted);
    });
  }

  async archive(userId: string, serviceId: string, expectedVersion: number) {
    return this.db.ormTransaction(async (tx) => {
      const { listing } = await this.lockOwnedListing(tx, userId, serviceId, true);
      if (listing.version !== expectedVersion) {
        throw new ConflictException({
          code: 'STALE_SERVICE_VERSION',
          message: 'This listing has changed. Reload before archiving.',
        });
      }
      if (listing.status === 'ARCHIVED') {
        throw new ConflictException({
          code: 'ARCHIVED_SERVICE_LISTING',
          message: 'This listing is already archived.',
        });
      }

      const shouldDetachLinkedRecord = await this.clearLinkedGoongRecordIdIfNeeded(
        tx,
        listing.discoveryRecordId,
      );
      const [archived] = await tx
        .update(serviceListings)
        .set({
          status: 'ARCHIVED',
          ...(shouldDetachLinkedRecord ? { discoveryRecordId: null } : {}),
          version: sql`${serviceListings.version} + 1`,
          updatedAt: sql`now()`,
        })
        .where(eq(serviceListings.id, listing.id))
        .returning();

      await this.withdrawProviderCatalogRecord(tx, listing.discoveryRecordId);
      return toServiceListing(archived);
    });
  }

  async lookupPlaceCandidates(userId: string, serviceId: string) {
    const target = await this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      const { listing } = await this.lockOwnedListing(tx, userId, serviceId, false);
      return {
        name: listing.name,
        address: listing.address,
        region: listing.region,
        goongMatchChoice: listing.goongMatchChoice,
        linkedGoongPlaceId: listing.linkedGoongPlaceId,
      };
    });

    let candidates: PlaceCandidate[];
    if (this.lookup) {
      try {
        candidates = await this.lookup.searchCandidates({
          name: target.name,
          address: target.address,
          region: target.region,
        });
      } catch (error) {
        if (error instanceof HttpException && error.getStatus() === 429) throw error;
        throw new ServiceUnavailableException({
          code: 'PLACE_LOOKUP_UNAVAILABLE',
          message: 'Goong place lookup is temporarily unavailable. Retry shortly.',
        });
      }
    } else if (this.maps) {
      try {
        const { lat, lng } = coordsForRegion(target.region);
        const queryText = sanitizePlaceQuery(`${target.name} ${target.address}`);
        if (queryText.length < 2) {
          candidates = [];
        } else {
          const result = await this.maps.search({ q: queryText, lat, lng }, true);
          candidates = await Promise.all(
            result.items.slice(0, 5).map(async (item) => {
              try {
                const detail = await this.maps!.detail(item.id, true);
                return {
                  placeId: item.id,
                  name: detail.name || item.name,
                  address: detail.address || item.address,
                  lat: detail.lat,
                  lng: detail.lng,
                };
              } catch (error) {
                if (error instanceof HttpException && error.getStatus() === 429) throw error;
                return {
                  placeId: item.id,
                  name: item.name,
                  address: item.address,
                  lat: null,
                  lng: null,
                };
              }
            }),
          );
        }
      } catch (error) {
        if (error instanceof HttpException && error.getStatus() === 429) throw error;
        throw new ServiceUnavailableException({
          code: 'PLACE_LOOKUP_UNAVAILABLE',
          message: 'Goong place lookup is temporarily unavailable. Retry shortly.',
        });
      }
    } else {
      throw new ServiceUnavailableException({
        code: 'PLACE_LOOKUP_UNAVAILABLE',
        message: 'Goong place lookup is temporarily unavailable. Retry shortly.',
      });
    }

    return {
      candidates,
      currentChoice: target.goongMatchChoice,
      linkedGoongPlaceId: target.linkedGoongPlaceId,
    };
  }

  async confirmPlaceMatch(userId: string, serviceId: string, dto: PlaceMatchDto) {
    const placeId = dto.choice === 'LINK_GOONG' ? dto.goongPlaceId?.trim() || '' : null;
    if (dto.choice === 'LINK_GOONG' && (!placeId || !validGoongPlaceId(placeId))) {
      throw new BadRequestException({
        code: placeId ? 'INVALID_GOONG_PLACE_ID' : 'GOONG_PLACE_ID_REQUIRED',
        message: placeId
          ? 'Use a valid Goong place identifier.'
          : 'Select a Goong candidate place ID or choose a new independent listing.',
      });
    }

    return this.db.ormTransaction(async (tx) => {
      const { listing } = await this.lockOwnedListing(tx, userId, serviceId, true);
      if (listing.status === 'ARCHIVED') {
        throw new ConflictException({
          code: 'ARCHIVED_SERVICE_LISTING',
          message: 'Archived service listings cannot change place matching.',
        });
      }
      if (listing.version !== dto.expectedVersion) {
        throw new ConflictException({
          code: 'STALE_SERVICE_VERSION',
          message: 'This listing has changed. Reload before saving.',
        });
      }
      if (dto.choice === listing.goongMatchChoice && placeId === listing.linkedGoongPlaceId) {
        return {
          listing: toServiceListing(listing),
          goongMatchChoice: listing.goongMatchChoice,
          linkedGoongPlaceId: listing.linkedGoongPlaceId,
        };
      }

      const matchChanged = dto.choice === 'NEW_PLACE' || placeId !== listing.linkedGoongPlaceId;
      const shouldDetachLinkedRecord =
        matchChanged &&
        (await this.clearLinkedGoongRecordIdIfNeeded(tx, listing.discoveryRecordId));

      const [updated] = await tx
        .update(serviceListings)
        .set({
          goongMatchChoice: dto.choice,
          linkedGoongPlaceId: placeId,
          ...(shouldDetachLinkedRecord ? { discoveryRecordId: null } : {}),
          status:
            listing.status === 'APPROVED' || listing.status === 'PENDING'
              ? 'DRAFT'
              : listing.status,
          version: sql`${serviceListings.version} + 1`,
          updatedAt: sql`now()`,
        })
        .where(eq(serviceListings.id, listing.id))
        .returning();

      if (listing.status === 'APPROVED') {
        await this.withdrawProviderCatalogRecord(tx, listing.discoveryRecordId);
      }

      return {
        listing: toServiceListing(updated),
        goongMatchChoice: updated.goongMatchChoice,
        linkedGoongPlaceId: updated.linkedGoongPlaceId,
      };
    });
  }
}
