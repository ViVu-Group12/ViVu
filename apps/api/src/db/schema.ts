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
    check('users_role_check', sql`role = ANY (ARRAY['TRAVELER'::text, 'ADMIN'::text])`),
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

export const reviews = pgTable(
  'reviews',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    discoveryRecordId: text('discovery_record_id').notNull(),
    authorUserId: uuid('author_user_id').notNull(),
    rating: integer().notNull(),
    content: text().notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    publicationState: text('publication_state').default('SUBMITTED').notNull(),
    evidenceVersion: integer('evidence_version').default(0).notNull(),
    submissionKey: text('submission_key'),
    payloadHash: text('payload_hash'),
  },
  (table) => [
    foreignKey({
      columns: [table.authorUserId],
      foreignColumns: [users.id],
      name: 'reviews_author_user_id_fkey',
    }).onDelete('cascade'),
    uniqueIndex('reviews_author_submission_key_idx')
      .on(table.authorUserId, table.submissionKey)
      .where(sql`${table.submissionKey} is not null`),
    index('reviews_discovery_record_idx').on(table.discoveryRecordId),
    index('reviews_author_idx').on(table.authorUserId),
    check(
      'reviews_discovery_record_id_check',
      sql`char_length(btrim(discovery_record_id)) between 1 and 1024`,
    ),
    check('reviews_rating_check', sql`rating between 1 and 5`),
    check('reviews_content_check', sql`char_length(btrim(content)) > 0`),
    check('reviews_evidence_version_check', sql`evidence_version >= 0`),
  ],
);

export const reviewAttachments = pgTable(
  'review_attachments',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    reviewId: uuid('review_id'),
    ownerUserId: uuid('owner_user_id').notNull(),
    discoveryRecordId: text('discovery_record_id').notNull(),
    kind: text().notNull(),
    privateStorageReference: text('private_storage_reference').notNull(),
    detectedFormat: text('detected_format'),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    uploadStatus: text('upload_status').default('UPLOADING').notNull(),
    isPublic: boolean('is_public').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.reviewId],
      foreignColumns: [reviews.id],
      name: 'review_attachments_review_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.ownerUserId],
      foreignColumns: [users.id],
      name: 'review_attachments_owner_user_id_fkey',
    }).onDelete('cascade'),
    unique('review_attachments_review_id_id_key').on(table.reviewId, table.id),
    index('review_attachments_owner_idx').on(table.ownerUserId),
    index('review_attachments_discovery_record_idx').on(table.discoveryRecordId),
    index('review_attachments_review_idx').on(table.reviewId),
    check(
      'review_attachments_kind_check',
      sql`kind in ('RECEIPT','PHOTO')`,
    ),
    check(
      'review_attachments_storage_check',
      sql`char_length(btrim(private_storage_reference)) > 0`,
    ),
    check('review_attachments_size_check', sql`size_bytes >= 0`),
    check(
      'review_attachments_status_check',
      sql`upload_status in ('UPLOADING','COMPLETED','FAILED')`,
    ),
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
