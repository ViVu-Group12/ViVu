# Local Database Setup & Drizzle ORM Developer Guide

This guide describes how to run and manage the ViVu PostgreSQL database locally, how Drizzle ORM is integrated into the backend architecture, and how developers write queries and migrations. For the complete 20-table schema diagram and constraint reference, see [Database ERD](./database-erd.md).

---

## 1. Local Database Setup

### Prerequisites
- Docker & Docker Compose
- Node.js >=22.22.3 (the unified CI uses24)

### Step-by-Step Setup

1. **Configure Environment Variables**
   Copy `.env.example` to `.env` in the repository root if you haven't already:
   ```bash
   cp .env.example .env
   ```
   Ensure `DATABASE_URL` is set:
   ```env
   DATABASE_URL=postgresql://vivu:vivu@localhost:55432/vivu
   TEST_DATABASE_URL=postgresql://vivu:vivu@localhost:55432/vivu_test
   BROWSER_DATABASE_URL=postgresql://vivu:vivu@localhost:55432/vivu_browser
   APP_ORIGIN=http://127.0.0.1:5173
   API_PORT=3000
   VITE_API_URL=http://localhost:3000/api
   ```
   > **Note:** Docker Compose binds PostgreSQL to localhost port `55432` by default.
   > If Windows reserves that port or another application uses it, set
   > `POSTGRES_PORT` in the root `.env` to an available port and use the same port
   > in all three database URLs. For example, `POSTGRES_PORT=61285` requires
   > `DATABASE_URL=postgresql://vivu:vivu@127.0.0.1:61285/vivu`, with matching
   > ports for `vivu_test` and `vivu_browser`. The database name and persistent
   > volume stay unchanged. Keep `.env` and credentials out of Git.

2. **Start the PostgreSQL Container**
   Run the database container in detached mode:
   ```bash
   docker compose up -d postgres
   ```
   To verify the container is healthy:
   ```bash
   docker compose ps
   ```

3. **Apply Database Migrations**
   Compose creates the application database `vivu`. Create the disposable test and browser databases once if needed; never drop existing data:
   ```bash
   docker compose exec postgres createdb -U vivu vivu_test
   docker compose exec postgres createdb -U vivu vivu_browser
   ```
   See the [account startup guide](../specs/user-management/implementation.md). Execute the migration script against the configured `DATABASE_URL` to apply pending Drizzle migrations:
   ```bash
   npm run db:migrate
   ```
   This script runs Drizzle ORM's migration engine (`apps/api/drizzle/`) and tracks applied versions in `drizzle.__drizzle_migrations`.

4. **Seed Development Data**
   Confirm the repeatable seed boundary:
   ```bash
   npm run db:seed
   ```
   No public credentials or demo tokens are seeded. Register and verify an account through the UI.

---

## 2. What is Drizzle ORM?

[Drizzle ORM](https://orm.drizzle.team/) is a lightweight, type-safe TypeScript ORM designed around SQL semantics.

### Key Characteristics

- **Zero-Abstraction Overhead**: Unlike heavyweight object-relational mappers, Drizzle does not introduce hidden entity managers, lazy loading traps, or complex query alteration. What you write closely mirrors the SQL executed.
- **Compile-Time Type Safety**: Types are inferred directly from TypeScript table definitions (`$inferSelect`, `$inferInsert`), eliminating out-of-sync type definitions.
- **PostgreSQL Native Support**: First-class support for PostgreSQL features including UUIDs (`uuid()`), generated columns, check constraints, composite unique indexes with conditions (`uniqueIndex().where()`), and locking (`for('update')`).
- **Separation of Schema and Migrations**: Schema is authored in TypeScript (`apps/api/src/db/schema.ts`), and Drizzle Kit (`drizzle-kit`) generates idempotent, reviewable SQL migration files (`apps/api/drizzle/*.sql`).

---

## 3. How Drizzle ORM is Used in ViVu

### Directory Structure

```text
apps/api/
├── drizzle.config.ts        # Drizzle Kit CLI configuration
├── drizzle/                 # Versioned SQL migration files and journal
│   ├── 0000_broken_ironclad.sql
│   ├── 0001_accounts.sql
│   ├── 0002_daily_activity_scheduling.sql
│   ├── 0003_discovery_catalog.sql
│   ├── 0004_content_moderation.sql
│   ├── 0005_trip_invitations.sql
│   ├── 0006_budget_expenses.sql
│   ├── 0007_reviews_and_attachments.sql
│   └── meta/_journal.json
├── scripts/
│   ├── migrate.cjs          # Programmatic migration runner
│   └── seed.cjs             # Development database seeder
└── src/
    ├── database.ts          # Database service exposing db.orm, db.ormTransaction and db.transaction
    ├── db/
    │   ├── index.ts         # Central re-export of schema and relations
    │   ├── schema.ts        # Table definitions and constraints (20 tables)
    │   └── relations.ts     # Drizzle relational declarations
    ├── activities/          # Daily activity scheduling service using Drizzle queries
    ├── reviews/             # Place reviews, ratings & private RECEIPT/PHOTO evidence service using Drizzle queries
    └── trips/
        └── trips.service.ts # Trip CRUD service using Drizzle queries
```

### Database Service (`apps/api/src/database.ts`)

The `Database` NestJS injectable provides access to Drizzle:
- `this.db.orm`: Drizzle query client for read and write queries.
- `this.db.ormTransaction(async (tx) => ...)`: Drizzle transaction for typed Trip operations.
- `this.db.transaction(async (client) => ...)`: Preserved node-postgres transaction interface for the existing account services; account conflict and identity checks stay unchanged.
- `this.db.pool`: Low-level `pg.Pool` connection for custom driver needs.

```typescript
import { Injectable } from '@nestjs/common';
import { Database } from '../database.js';
import { trips, tripMembers } from '../db/index.js';
import { eq, and } from 'drizzle-orm';

@Injectable()
export class ExampleService {
  constructor(private readonly db: Database) {}

  async findUserTrips(userId: string) {
    return this.db.orm
      .select()
      .from(trips)
      .innerJoin(tripMembers, eq(tripMembers.tripId, trips.id))
      .where(and(eq(tripMembers.userId, userId), eq(tripMembers.active, true)));
  }
}
```

### Common Query Patterns

#### 1. Insert with Returning
```typescript
const [created] = await tx
  .insert(trips)
  .values({
    ownerId: userId,
    title: dto.title.trim(),
    destination: dto.destination.trim(),
    startDate: dto.startDate,
    endDate: dto.endDate,
    timezone: dto.timezone,
  })
  .returning({ id: trips.id });
```

#### 2. Locking for Update (`SELECT ... FOR UPDATE`)
To avoid race conditions and stale writes during concurrent updates:
```typescript
const [current] = await tx
  .select({
    id: trips.id,
    version: trips.version,
  })
  .from(trips)
  .where(eq(trips.id, tripId))
  .for('update', { of: trips });
```

#### 3. Atomic Updates with Version Increment
```typescript
await tx
  .update(trips)
  .set({
    title: dto.title?.trim(),
    version: sql`${trips.version} + 1`,
    updatedAt: sql`now()`,
  })
  .where(eq(trips.id, tripId));
```

#### 4. Safe Conflicts (`ON CONFLICT DO NOTHING`)
```typescript
await tx
  .insert(tripDays)
  .values(days)
  .onConflictDoNothing();
```

#### 5. Transactional Advisory Locks for Idempotent Multi-Row Writes
When an idempotent write also locks and links child rows (such as linking `review_attachments` to a new `reviews` row), serialize concurrent retries per `(authorId, submissionKey)` at the start of the transaction:
```typescript
await tx.execute(
  sql`select pg_advisory_xact_lock(hashtext(${principal.id}), hashtext(${submissionKey}))`,
);
```

---

## 4. Database Migration Workflow

When entity schemas need modification:

1. **Edit Schema Definition**:
   Update `apps/api/src/db/schema.ts` (and `relations.ts` if adding relations).

2. **Generate New Migration**:
   Run Drizzle Kit from the project root:
   ```bash
   npm run db:generate
   ```
   Drizzle Kit compares the schema against previous migration journal snapshots and generates a new migration file in `apps/api/drizzle/`.

3. **Review Generated SQL**:
   Inspect the newly created `.sql` file in `apps/api/drizzle/` to verify constraints and statements.

4. **Apply Migration Locally**:
   ```bash
   npm run db:migrate
   ```

5. **Verify Tests**:
   Run the verification suite:
   ```bash
   npm run verify
   ```


## Account migration history and unified CI

`apps/api/drizzle/0000_broken_ironclad.sql` stays unchanged. The single consolidated
`apps/api/drizzle/0001_accounts.sql` contains account and email-first signup schema
DDL generated by Drizzle Kit from the pgTable definitions in `src/db/schema.ts`,
followed by `0002_daily_activity_scheduling.sql` (activity notes and scheduling versions)
and `0003_discovery_catalog.sql` (`discovery_records`), `0004_content_moderation.sql`
(`decision_audit` and `review_set_versions`), `0005_trip_invitations.sql`
(`trip_invitations`), `0006_budget_expenses.sql` (`expenses` and `expense_shares`),
and `0007_reviews_and_attachments.sql` (`reviews` and `review_attachments`, including `is_public`).
The resulting schema has **20 active tables** and **eight Drizzle journal entries** (see
[Database ERD](./database-erd.md)). Data normalization, session revocation and PostgreSQL
identity-trigger SQL remain custom migration steps. Drizzle's native
migrator executes new migrations and writes `drizzle.__drizzle_migrations`.

The compatibility runner validates canonical LF/CRLF checksums before adopting
the original `001_trip_crud.sql` entry from the old `schema_migrations` audit
history. It records the already-applied baseline without replaying Trip DDL, then
applies the account migration. The old ledger is retained as audit history. An
existing main Drizzle core upgrades normally; an unjournaled core is validated before adoption.
Incomplete/unknown history, changed SQL, an incompatible core or ambiguous account
schema fails for owner review. This is not an automatic repair or reset tool.

Tests use randomly named disposable databases under the dedicated test parent; the
role needs CREATEDB. The configured parent and application databases are never reset.
Database-backed suites skip when `TEST_DATABASE_URL` is absent or empty. Configured
test URLs must be local and end in `_test`; browser URLs must be local and end in `_browser`.
`.github/workflows/ci.yml` now includes formatting, lint, typechecks, builds, isolated
DB preparation, migration replay, safe seed, API/web tests, Chromium acceptance,
documentation regressions and source fingerprinting. It replaces accounts.yml.


### Table creation follows the CRUD schema workflow

Define tables, columns, checks, foreign keys and indexes with pgTable in
apps/api/src/db/schema.ts, then run `npm run db:generate` from the root. Drizzle Kit
emits the CREATE TABLE / ALTER TABLE SQL and migration snapshots, just as for CRUD.
The active account migration DDL was regenerated through that command. Only the
original `apps/api/migrations/001_trip_crud.sql` remains as an immutable legacy
audit input; duplicate legacy account SQL files were removed.

There are no migration hash-transition overrides. Semantic edits to applied SQL
and unknown migration history are rejected. Databases that applied older private
account migrations require owner-controlled reconciliation before using the
consolidated migration; the runner does not silently rewrite their history.
