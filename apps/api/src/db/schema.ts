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
  primaryKey,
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

export const catalogMenuProfiles = pgTable(
  'catalog_menu_profiles',
  {
    importKey: text('import_key').primaryKey(),
    providerId: text('provider_id').unique(),
    sourceUrl: text('source_url').notNull(),
    checkedAt: date('checked_at').notNull(),
    menu: jsonb('menu').notNull(),
    profile: jsonb('profile').notNull(),
  },
  () => [
    check('menu_array_check', sql`jsonb_typeof(menu) = 'array'`),
    check(
      'menu_profile_check',
      sql`jsonb_typeof(profile) = 'object' and profile ? 'ingredientKnowledge' and profile->>'ingredientKnowledge' in ('PARTIAL','UNKNOWN') and profile->>'crossContactKnowledge' is not distinct from 'UNKNOWN' and jsonb_typeof(profile->'evidence') is not distinct from 'array'`,
    ),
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

export const decisionAudit = pgTable(
  'decision_audit',
  {
    id: uuid().defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    targetVersion: integer('target_version').notNull(),
    action: text().notNull(),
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

export const reviewSetVersions = pgTable(
  'review_set_versions',
  {
    recordId: text('record_id').primaryKey(),
    version: bigint({ mode: 'bigint' })
      .default(sql`1`)
      .notNull(),
  },
  (table) => [check('review_set_versions_positive', sql`${table.version} > 0`)],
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
    budgetVnd: bigint('budget_vnd', { mode: 'bigint' }),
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
    check('trips_budget_vnd_check', sql`budget_vnd is null or budget_vnd >= 0`),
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
    unique('trip_members_trip_id_id_key').on(table.tripId, table.id),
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
    lat: doublePrecision(),
    lng: doublePrecision(),
    position: integer().default(0).notNull(),
    version: integer().default(0).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tripDayId],
      foreignColumns: [tripDays.id],
      name: 'activities_trip_day_id_fkey',
    }).onDelete('cascade'),
    check(
      'activities_coordinates_check',
      sql`(lat is null and lng is null) or (lat is not null and lng is not null and lat between -90 and 90 and lng between -180 and 180)`,
    ),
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
    check(
      'reviews_publication_state_check',
      sql`publication_state in ('PUBLISHED','SUBMITTED','HIDDEN','REJECTED','REMOVED')`,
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
    index('review_attachments_owner_idx').on(table.ownerUserId),
    index('review_attachments_discovery_record_idx').on(table.discoveryRecordId),
    index('review_attachments_review_idx').on(table.reviewId),
    check('review_attachments_kind_check', sql`kind in ('RECEIPT','PHOTO')`),
    check(
      'review_attachments_storage_check',
      sql`char_length(btrim(private_storage_reference)) > 0`,
    ),
    check('review_attachments_size_check', sql`size_bytes >= 0`),
    check(
      'review_attachments_status_check',
      sql`upload_status in ('UPLOADING','COMPLETED','FAILED')`,
    ),
    check(
      'review_attachments_public_photo_check',
      sql`not is_public or (kind = 'PHOTO' and detected_format is not null and detected_format in ('image/jpeg','image/png','image/webp'))`,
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

export const expenses = pgTable(
  'expenses',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tripId: uuid('trip_id').notNull(),
    payerMemberId: uuid('payer_member_id').notNull(),
    amountVnd: bigint('amount_vnd', { mode: 'bigint' }).notNull(),
    description: text().notNull(),
    incurredOn: date('incurred_on').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique('expenses_trip_id_id_key').on(table.tripId, table.id),
    foreignKey({
      columns: [table.tripId],
      foreignColumns: [trips.id],
      name: 'expenses_trip_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tripId, table.payerMemberId],
      foreignColumns: [tripMembers.tripId, tripMembers.id],
      name: 'expenses_trip_payer_member_fkey',
    }).onDelete('restrict'),
    check('expenses_amount_vnd_check', sql`amount_vnd > 0`),
    check('expenses_description_check', sql`length(btrim(description)) > 0`),
    index('expenses_trip_order_idx').on(table.tripId, table.incurredOn, table.createdAt, table.id),
  ],
);

export const expenseShares = pgTable(
  'expense_shares',
  {
    tripId: uuid('trip_id').notNull(),
    expenseId: uuid('expense_id').notNull(),
    memberId: uuid('member_id').notNull(),
    amountVnd: bigint('amount_vnd', { mode: 'bigint' }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.expenseId, table.memberId], name: 'expense_shares_pkey' }),
    foreignKey({
      columns: [table.tripId, table.expenseId],
      foreignColumns: [expenses.tripId, expenses.id],
      name: 'expense_shares_trip_expense_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.tripId, table.memberId],
      foreignColumns: [tripMembers.tripId, tripMembers.id],
      name: 'expense_shares_trip_member_fkey',
    }).onDelete('restrict'),
    check('expense_shares_amount_vnd_check', sql`amount_vnd >= 0`),
    index('expense_shares_member_idx').on(table.memberId),
    index('expense_shares_trip_member_idx').on(table.tripId, table.memberId),
  ],
);

export const tripInvitations = pgTable(
  'trip_invitations',
  {
    id: uuid().defaultRandom().primaryKey(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    email: text().notNull(),
    role: text().notNull(),
    codeHash: text('code_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [
    index('trip_invitations_trip_email').on(t.tripId, t.email),
    check('trip_invitations_role', sql`role in ('EDITOR','VIEWER')`),
    check(
      'trip_invitations_email',
      sql`email=lower(btrim(email)) and length(email) between 1 and 254`,
    ),
    check('trip_invitations_state', sql`consumed_at is null or revoked_at is null`),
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
    discoveryRecordId: uuid('discovery_record_id').references(() => discoveryRecords.id, {
      onDelete: 'set null',
    }),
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
    goongMatchChoice: text('goong_match_choice', {
      enum: ['UNDECIDED', 'LINK_GOONG', 'NEW_PLACE'],
    })
      .default('UNDECIDED')
      .notNull(),
    linkedGoongPlaceId: text('linked_goong_place_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('service_listings_active_discovery_record_idx')
      .on(table.discoveryRecordId)
      .where(sql`${table.discoveryRecordId} is not null and ${table.status} <> 'ARCHIVED'`),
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
    check(
      'service_listings_goong_choice_check',
      sql`(${table.goongMatchChoice} = 'LINK_GOONG' and ${table.linkedGoongPlaceId} is not null and length(btrim(${table.linkedGoongPlaceId})) > 0) or (${table.goongMatchChoice} in ('UNDECIDED', 'NEW_PLACE') and ${table.linkedGoongPlaceId} is null)`,
    ),
  ],
);
