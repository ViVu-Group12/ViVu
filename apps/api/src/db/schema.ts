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
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';


export const users = pgTable(
  'users',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    email: text().notNull(),
    displayName: text('display_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text().default('TRAVELER').notNull(),
  },
  (table) => [
    unique('users_email_key').on(table.email),
    check(
      'users_email_normalized_check',
      sql`email = lower(btrim(email))`,
    ),
    check(
      'users_display_name_check',
      sql`length(btrim(display_name)) > 0`,
    ),
    check(
      'users_password_hash_check',
      sql`length(btrim(password_hash)) > 0`,
    ),
    check(
      'users_role_check',
      sql`role = ANY (ARRAY['TRAVELER'::text, 'ADMIN'::text])`,
    ),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    userId: uuid('user_id').notNull(),
    tokenHash: text('token_hash').notNull(),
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
    check(
      'trip_days_itinerary_version_check',
      sql`itinerary_version >= 0`,
    ),
  ],
);

export const activities = pgTable(
  'activities',
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    tripDayId: uuid('trip_day_id').notNull(),
    title: text().notNull(),
    startAt: timestamp('start_at', {
      withTimezone: true,
      mode: 'string',
    }).notNull(),
    endAt: timestamp('end_at', {
      withTimezone: true,
      mode: 'string',
    }).notNull(),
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
    check(
      'activities_title_check',
      sql`length(btrim(title)) > 0`,
    ),
    check('activities_position_check', sql`position >= 0`),
    check('activities_version_check', sql`version >= 0`),
  ],
);
