import {
  pgTable,
  unique,
  check,
  uuid,
  text,
  foreignKey,
  timestamp,
  date,
  integer,
  uniqueIndex,
  boolean,
  index,
  bigint,
  doublePrecision,
  jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const discoveryRecords = pgTable(
  'discovery_records',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    providerId: text('provider_id').notNull().unique(),
    name: text().notNull(),
    kind: text().notNull(),
    region: text().notNull(),
    address: text().notNull(),
    lat: doublePrecision().notNull(),
    lng: doublePrecision().notNull(),
    categories: text().array().notNull(),
    indicativePrice: bigint('indicative_price', { mode: 'bigint' }),
    websiteUrl: text('website_url'),
    phone: text(),
    sourceUrl: text('source_url').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull(),
    sourceUpdatedAt: timestamp('source_updated_at', { withTimezone: true }),
    eligible: boolean().default(true).notNull(),
    searchText: text('search_text').notNull(),
  },
  (table) => [
    index('discovery_region_kind_idx').on(table.region, table.kind),
    check('discovery_kind_check', sql`kind in ('DESTINATION','FOOD','RESTAURANT','HOTEL')`),
    check('discovery_coordinates_check', sql`lat between 8 and 24 and lng between 102 and 118`),
    check('discovery_price_check', sql`indicative_price is null or indicative_price >= 0`),
    check('discovery_name_check', sql`char_length(btrim(name)) between 1 and 500`),
    check('discovery_region_check', sql`char_length(btrim(region)) > 0`),
    check('discovery_provider_id_check', sql`char_length(btrim(provider_id)) > 0`),
    check('discovery_source_url_check', sql`source_url ~* '^https?://[^[:space:][:cntrl:]]+$'`),
  ],
);

export const users = pgTable(
  'users',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    email: text().notNull(),
    displayName: text('display_name').default('Traveler').notNull(),
    passwordHash: text('password_hash'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true, mode: 'string' }),
    authMethod: text('auth_method').default('legacy').notNull(),
    role: text().default('TRAVELER').notNull(),
  },
  (table) => [
    unique('users_email_key').on(table.email),
    check('users_email_normalized', sql`email=lower(btrim(email)) and char_length(email)<=254`),
    check('users_display_name_length', sql`char_length(btrim(display_name)) between 3 and 30`),
    check(
      'users_credential_kind',
      sql`(auth_method='password' and password_hash is not null) or (auth_method in ('google','legacy') and password_hash is null)`,
    ),
    check(
      'users_role_check',
      sql`role = ANY (ARRAY['TRAVELER'::text, 'PROVIDER'::text, 'ADMIN'::text])`,
    ),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: 'sessions_user_id_fkey',
    }).onDelete('cascade'),
    unique('sessions_token_hash_key').on(table.tokenHash),
    index('sessions_user_idx').on(table.userId),
    index('sessions_expiry_idx').on(table.expiresAt),
  ],
);

export const trips = pgTable(
  'trips',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    ownerId: uuid('owner_id').notNull(),
    title: text().notNull(),
    destination: text().notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    timezone: text().notNull(),
    version: integer().default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.ownerId],
      foreignColumns: [users.id],
      name: 'trips_owner_id_fkey',
    }),
    check('trips_title_check', sql`length(TRIM(BOTH FROM title)) > 0`),
    check('trips_destination_check', sql`length(TRIM(BOTH FROM destination)) > 0`),
    check('trips_version_check', sql`version >= 0`),
    check('trips_check', sql`start_date <= end_date`),
  ],
);

export const tripMembers = pgTable(
  'trip_members',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tripId: uuid('trip_id').notNull(),
    userId: uuid('user_id').notNull(),
    role: text().notNull(),
    active: boolean().default(true).notNull(),
  },
  (table) => [
    uniqueIndex('one_active_trip_owner')
      .using('btree', table.tripId.asc().nullsLast().op('uuid_ops'))
      .where(sql`((role = 'OWNER'::text) AND (active = true))`),
    foreignKey({
      columns: [table.tripId],
      foreignColumns: [trips.id],
      name: 'trip_members_trip_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: 'trip_members_user_id_fkey',
    }),
    unique('trip_members_trip_id_user_id_key').on(table.tripId, table.userId),
    check(
      'trip_members_role_check',
      sql`role = ANY (ARRAY['OWNER'::text, 'EDITOR'::text, 'VIEWER'::text])`,
    ),
  ],
);

export const tripDays = pgTable(
  'trip_days',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tripId: uuid('trip_id').notNull(),
    date: date().notNull(),
    itineraryVersion: integer('itinerary_version').default(0).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tripId],
      foreignColumns: [trips.id],
      name: 'trip_days_trip_id_fkey',
    }).onDelete('cascade'),
    unique('trip_days_trip_id_date_key').on(table.tripId, table.date),
    check('trip_days_itinerary_version_check', sql`itinerary_version >= 0`),
  ],
);

export const activities = pgTable(
  'activities',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tripDayId: uuid('trip_day_id').notNull(),
    title: text().notNull(),
    startAt: timestamp('start_at', { withTimezone: true, mode: 'string' }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true, mode: 'string' }).notNull(),
    note: text(),
    position: integer().default(0).notNull(),
    version: integer().default(0).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tripDayId],
      foreignColumns: [tripDays.id],
      name: 'activities_trip_day_id_fkey',
    }).onDelete('cascade'),
    check('activities_check', sql`start_at < end_at`),
    check('activities_title_check', sql`length(btrim(title)) > 0`),
    check('activities_position_check', sql`position >= 0`),
    check('activities_version_check', sql`version >= 0`),
  ],
);

export const googleIdentities = pgTable(
  'google_identities',
  {
    subject: text().primaryKey(),
    userId: uuid('user_id').notNull().unique('google_identities_user_id_key'),
  },
  (t) => [
    foreignKey({
      columns: [t.userId],
      foreignColumns: [users.id],
      name: 'google_identities_user_id_fkey',
    }).onDelete('cascade'),
    check('google_identities_subject_check', sql`char_length(${t.subject}) between 1 and 255`),
  ],
);
export const googleAuthFlows = pgTable(
  'google_auth_flows',
  {
    stateHash: text('state_hash').primaryKey(),
    bindingHash: text('binding_hash').notNull(),
    verifierEncrypted: text('verifier_encrypted').notNull(),
    nonce: text().notNull(),
    rememberMe: boolean('remember_me').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true, mode: 'string' }),
  },
  (t) => [index('google_flows_expiry_idx').on(t.expiresAt)],
);
export const authRateLimits = pgTable(
  'auth_rate_limits',
  {
    keyHash: text('key_hash').primaryKey(),
    windowStart: bigint('window_start', { mode: 'number' }).notNull(),
    hits: integer().notNull(),
  },
  (t) => [
    check('auth_rate_limits_hits_check', sql`${t.hits} > 0`),
    index('auth_rate_window_idx').on(t.windowStart),
  ],
);

export const signupStates = pgTable(
  'signup_states',
  {
    email: text().primaryKey(),
    version: integer().default(0).notNull(),
    challengeId: uuid('challenge_id'),
    codeHash: text('code_hash'),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }),
    attempts: integer().default(0).notNull(),
    deliveryStatus: text('delivery_status').default('unused').notNull(),
    reservedAt: timestamp('reserved_at', { withTimezone: true, mode: 'string' }),
  },
  (t) => [
    check(
      'signup_states_email_check',
      sql`${t.email}=lower(btrim(${t.email})) and length(${t.email})<=254`,
    ),
    check('signup_states_attempts_check', sql`${t.attempts} between 0 and 5`),
    check(
      'signup_states_delivery_status_check',
      sql`${t.deliveryStatus} in ('unused','pending','sent','failed','consumed')`,
    ),
  ],
);
export const signupDispatches = pgTable(
  'signup_dispatches',
  {
    challengeId: uuid('challenge_id').primaryKey(),
    email: text().notNull(),
    reservedAt: timestamp('reserved_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.email],
      foreignColumns: [signupStates.email],
      name: 'signup_dispatches_email_fkey',
    }),
    index('signup_dispatches_email_time').on(t.email, t.reservedAt),
  ],
);
export const signupProofs = pgTable(
  'signup_proofs',
  {
    tokenHash: text('token_hash').primaryKey(),
    email: text().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' })
      .default(sql`now()+interval '10 minutes'`)
      .notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true, mode: 'string' }),
  },
  (t) => [
    foreignKey({
      columns: [t.email],
      foreignColumns: [signupStates.email],
      name: 'signup_proofs_email_fkey',
    }),
    check('signup_proofs_token_hash_check', sql`${t.tokenHash} ~ '^[a-f0-9]{64}$'`),
    index('signup_proofs_email').on(t.email),
  ],
);

export const providerProfiles = pgTable(
  'provider_profiles',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    businessName: text('business_name').notNull(),
    address: text().notNull(),
    contactEmail: text('contact_email').notNull(),
    websiteUrl: text('website_url'),
    phone: text(),
    photoUrls: text('photo_urls')
      .array()
      .default(sql`ARRAY[]::text[]`)
      .notNull(),
    status: text({ enum: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED'] })
      .default('DRAFT')
      .notNull(),
    version: integer().default(1).notNull(),
    lastDecisionReason: text('last_decision_reason'),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      'provider_profiles_status_check',
      sql`${table.status} in ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED')`,
    ),
    check('provider_profiles_version_check', sql`${table.version} >= 1`),
  ],
);

export type ListingMenuItem = {
  name: string;
  priceVnd: number;
};

export const serviceListings = pgTable(
  'service_listings',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    providerProfileId: uuid('provider_profile_id')
      .notNull()
      .references(() => providerProfiles.id, { onDelete: 'cascade' }),
    discoveryRecordId: uuid('discovery_record_id')
      .unique()
      .references(() => discoveryRecords.id, { onDelete: 'set null' }),
    name: text().notNull(),
    kind: text({ enum: ['RESTAURANT', 'HOTEL'] }).notNull(),
    region: text().notNull(),
    address: text().notNull(),
    description: text().notNull(),
    websiteUrl: text('website_url'),
    phone: text(),
    menuItems: jsonb('menu_items').$type<ListingMenuItem[]>(),
    indicativeNightlyPriceVnd: integer('indicative_nightly_price_vnd'),
    photoUrls: text('photo_urls')
      .array()
      .default(sql`ARRAY[]::text[]`)
      .notNull(),
    status: text({ enum: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED'] })
      .default('DRAFT')
      .notNull(),
    visibility: text({ enum: ['VISIBLE', 'HIDDEN'] })
      .default('VISIBLE')
      .notNull(),
    version: integer().default(1).notNull(),
    lastDecisionReason: text('last_decision_reason'),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('service_listings_profile_idx').on(table.providerProfileId),
    index('service_listings_status_idx').on(table.status, table.visibility),
    check('service_listings_kind_check', sql`${table.kind} in ('RESTAURANT', 'HOTEL')`),
    check(
      'service_listings_status_check',
      sql`${table.status} in ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED')`,
    ),
    check('service_listings_visibility_check', sql`${table.visibility} in ('VISIBLE', 'HIDDEN')`),
    check('service_listings_version_check', sql`${table.version} >= 1`),
    check(
      'service_listings_price_check',
      sql`${table.indicativeNightlyPriceVnd} is null or ${table.indicativeNightlyPriceVnd} >= 0`,
    ),
  ],
);

export const decisionAudit = pgTable(
  'decision_audit',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    actorUserId: uuid('actor_user_id').notNull(),
    targetType: text('target_type', { enum: ['PROFILE', 'LISTING', 'REVIEW'] }).notNull(),
    targetId: text('target_id').notNull(),
    targetVersion: integer('target_version').notNull(),
    action: text({ enum: ['APPROVE', 'REJECT', 'HIDE', 'RESTORE'] }).notNull(),
    reason: text(),
    decidedAt: timestamp('decided_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    previousState: text('previous_state').notNull(),
    resultingState: text('resulting_state').notNull(),
  },
  (table) => [
    unique('decision_audit_target_version_key').on(
      table.targetType,
      table.targetId,
      table.targetVersion,
    ),
    check('decision_audit_version_positive', sql`${table.targetVersion} > 0`),
    check(
      'decision_audit_action_matches_target',
      sql`(${table.targetType} in ('PROFILE','LISTING') and ${table.action} in ('APPROVE','REJECT'))
        or (${table.targetType} in ('LISTING','REVIEW') and ${table.action} in ('HIDE','RESTORE'))`,
    ),
    check(
      'decision_audit_reason_required',
      sql`${table.action} = 'APPROVE' or (${table.reason} is not null and length(btrim(${table.reason})) > 0)`,
    ),
  ],
);
