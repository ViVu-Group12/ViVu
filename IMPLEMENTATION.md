# Trip CRUD development

Issue #8 implements the US003–US004 vertical slice with React, NestJS and PostgreSQL.
Use Node.js 22.22.3 or newer.

## Run locally

1. Copy `.env.example` to `.env` and export `DATABASE_URL` in the API shell.
2. Start PostgreSQL: `docker compose up -d postgres`.
3. Install packages: `npm install`.
4. Run `npm run db:migrate`, then `npm run db:seed`.
5. In separate shells run `npm run dev:api` and `npm run dev:web`.

For database architecture, Drizzle ORM query patterns, and schema migration instructions, see the [Database Guide](docs/database-guide.md).

The repeatable development seed creates `traveler@vivu.local` and the non-production
Bearer token `dev-traveler-token`. The web client uses it only when no session is
already stored under `vivu.session`.

## Security and behavior

- Every endpoint resolves a live, unrevoked database session.
- Private reads return 404 to callers without active membership.
- Create stores Trip, Owner membership and inclusive TripDays atomically.
- Update locks the Trip, requires Owner role and the current version, and refuses
  to remove days containing Activities.
- Delete requires Owner role plus an explicit `X-Confirm-Delete` value equal to
  the Trip ID. Cascades are scoped through foreign keys.
