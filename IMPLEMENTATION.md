# ViVu application development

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

- Every private Trip endpoint resolves a live, unrevoked database session.
- Private reads return 404 to callers without active membership.
- Create stores Trip, Owner membership and inclusive TripDays atomically.
- Update locks the Trip, requires Owner role and the current version, and refuses
  to remove days containing Activities.
- Delete requires Owner role plus an explicit `X-Confirm-Delete` value equal to
  the Trip ID. Cascades are scoped through foreign keys.

## Natural-language discovery (US019)

Open the discovery section of the web app. With no provider credentials, the manual filters use the curated starter catalog. The natural-language endpoint exposes a recoverable fallback when provider access is unavailable.

Set `OPENAI_API_KEY` in the ignored root `.env` or the API process environment. `OPENAI_MODEL` defaults to `gpt-5.4-mini`. Set `VIVU_DISCOVERY_OPENAI_WEB_SEARCH=1` to enable hosted web lookup with the same API key. Restart the API after configuration changes. The API uses the [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses) with `store: false`. Provider privacy and retention terms still apply.

To opt in to live Google Places, enable Places API (New) in the project and set the server-only `VIVU_DISCOVERY_GOOGLE_PLACES_KEY`. For an inline map of a selected result, enable Maps Embed API and set the separate, referrer-restricted `VITE_GOOGLE_MAPS_EMBED_KEY`, then restart the web dev server. External map and directions links work without an embed key. Provider terms, request limits, billing, privacy disclosures and production credentials are deployment setup.

Do not place server credentials in a `VITE_` variable. The discovery slice uses no database migration. See the [US019 architecture and flow report](specs/discovery-and-external-contact/us-019-natural-language-discovery/architecture-report.md) for requests, tool ordering, failures and map/planner integration.
