# Local Database Setup & Drizzle ORM Developer Guide

This guide describes how to run and manage the ViVu PostgreSQL database locally, how Drizzle ORM is integrated into the backend architecture, and how developers write queries and migrations.

---

## 1. Local Database Setup

### Prerequisites
- Docker & Docker Compose
- Node.js (>= 20.12 or Node.js 22 LTS recommended)

### Step-by-Step Setup

1. **Configure Environment Variables**  
   Copy `.env.example` to `.env` in the repository root if you haven't already:
   ```bash
   cp .env.example .env
   ```
   Ensure `DATABASE_URL` is set:
   ```env
   DATABASE_URL=postgresql://vivu:vivu@localhost:55432/vivu
   API_PORT=3000
   VITE_API_URL=http://localhost:3000/api
   ```
   > **Note:** The host port mapped by Docker Compose is `55432` to avoid collisions with any local PostgreSQL instance running on standard port `5432`.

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
   Execute the migration script to apply all pending Drizzle schema migrations:
   ```bash
   npm run db:migrate
   ```
   This script runs Drizzle ORM's migration engine (`apps/api/drizzle/`) and tracks applied versions in `drizzle.__drizzle_migrations`.

4. **Seed Development Data**  
   Populate initial mock users and test authentication sessions:
   ```bash
   npm run db:seed
   ```
   This seeds `traveler@vivu.local` with the Bearer session token `dev-traveler-token`.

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
│   ├── 0000_*.sql
│   └── meta/_journal.json
├── scripts/
│   ├── migrate.cjs          # Programmatic migration runner
│   └── seed.cjs             # Development database seeder
└── src/
    ├── database.ts          # Database service exposing db.orm and db.transaction
    ├── db/
    │   ├── index.ts         # Central re-export of schema and relations
    │   ├── schema.ts        # Table definitions and constraints
    │   └── relations.ts     # Drizzle relational declarations
    └── trips/
        └── trips.service.ts # Service using Drizzle queries
```

### Database Service (`apps/api/src/database.ts`)

The `Database` NestJS injectable provides access to Drizzle:
- `this.db.orm`: Drizzle query client for read and write queries.
- `this.db.transaction(async (tx) => ...)`: Wraps operations inside an ACID transaction with automatic `BEGIN`, `COMMIT`, and `ROLLBACK`.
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


## Safe adoption and regression checks

The migration runner serializes its own invocations using a PostgreSQL session
advisory lock. It examines journal rows, so an existing empty journal can recover.
Before marking a legacy database as migrated, it checks the initial Drizzle snapshot's
required columns, types, nullability, defaults, keys, foreign keys, validated checks
and indexes. Extra tables or columns are allowed. An incompatible schema fails with
an explicit Legacy schema error; it is not automatically repaired or reset.
Journal creation and baseline insertion run in one transaction and roll back on
failure. A complete legacy database retains its existing rows. After adoption,
Drizzle applies pending migrations using the same locked connection.

Run `npm test` for the unit tests. PostgreSQL regressions additionally run when
`TEST_DATABASE_URL` is exported or present in the ignored root.env. The URL must
point to a local database whose name ends in `_test`, and the role needs `CREATEDB`.
Each case creates and removes its own randomly named `vivu_drizzle_test_*` database;
it never resets the database named in the URL. Without this setting the integration
suite is reported as skipped, not as an executed PostgreSQL verification.

On Windows with Python installed as `python`, the equivalent of `npm run verify`
is `python tools/validate_docs.py`, `npm run typecheck`, then `npm test`.
