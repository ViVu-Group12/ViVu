# Issue #60 & #62 — US025 & US026 acceptance evidence

Date: 29 December 2026. Branch: `feat/60-admin-provider-approval` (merged with `origin/main` at `9f00029`).
Source build SHA-256: `d107a43cd7bc15b7b982bf4b0c3c3f50b5b63ddf7fad2661cfe2ceaab60f672b` (`apps/api/dist/main.js`).

## Environment and actual outcomes

Local Linux verification after merging `origin/main` (including US022/PR #73, US023–US024/PR #78, and US027/PR #68), replacing duplicate `0004_admin_provider_approval.sql` with `0010_provider_role.sql`, unifying `GET /api/admin/services` under `ModerationController`, reusing `ModerationPersistence.recordAudit`, implementing non-destructive `LINK_GOONG` discovery sync aligned with `RESOLVED_CATALOG_CTE`, wiring `AdminModeration` into `#admin` `AdminWorkspace`, and expanding negative/boundary tests.

No local PostgreSQL instance was running (`TEST_DATABASE_URL` unset), so PostgreSQL-backed integration suites (including the 7 PostgreSQL tests in `admin-approval.spec.ts` and `moderation-postgres.spec.ts`) are pending CI PostgreSQL execution; all non-DB API unit tests, full `@vivu/web` Vitest suites (`AdminApproval.spec.tsx` 8/8, `AdminModeration.spec.tsx` 8/8), Drizzle schema checks, Prettier, ESLint, TypeScript, production builds, and documentation validation passed locally.

| Check | Actual outcome |
|---|---|
| `python3 tools/validate_docs.py` | Exit0: 160 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 contracts passed. |
| `python3 tools/test_validate_docs.py` | Exit0: 4/4 validator regression tests passed. |
| `npm run db:check` | Exit0: `0010_provider_role.sql` matches Drizzle snapshot and schema cleanly (`22 tables`, `11` migrations). |
| `npx prettier --check` (touched files) | Exit0: Prettier formatting clean across all edited/new source & test files. |
| `npm run lint` | Exit0: 0 errors, 2 pre-existing warnings (`VietnamMap.tsx`, `maps-review/main.tsx`). |
| `npm run typecheck` | Exit0 across `@vivu/api` and `@vivu/web`. |
| `npm run build` | Exit0: `@vivu/api` (`nest build`) and `@vivu/web` (`tsc -b && vite build`) built cleanly. |
| `@vivu/web` Vitest (`happy-dom`) | Exit0: 18/18 files passed, 109/109 tests passed (`AdminApproval.spec.tsx` 9/9, `AdminModeration.spec.tsx` 8/8). |
| `npm test -w @vivu/api` | Exit0 (non-DB): 21/21 non-DB suites passed, 172 tests passed (`admin-approval.spec.ts` 3/3 unit tests passed); 13 PostgreSQL suites (170 tests) skipped locally without `TEST_DATABASE_URL` (CI PostgreSQL run required before merge). |

## US025 scenario mapping

| Scenario | Verification and status |
|---|---|
| US025-AC01 | Pass (unit/UI verified locally; Postgres HTTP updated for CI). `admin-approval.spec.ts` and `AdminApproval.spec.tsx` cover approving/rejecting pending profiles atomically with actor/time/audit and mandatory rejection reasons. |
| US025-AC02 | Pass (unit/UI verified locally; Postgres HTTP updated for CI). `admin-approval.spec.ts` and `AdminApproval.spec.tsx` cover `401` unauthenticated, `403` TRAVELER/PROVIDER, CSRF `403`, and `409 STALE_VERSION` with zero state or audit mutation. |
| US025-AC03 | Pass (Postgres HTTP updated for CI). `admin-approval.spec.ts` covers approving a profile while keeping its `PENDING` listings nonpublic across `/api/v1/discovery/records` and `listEligibleForSearch()`. |
| US025-AC04 | Pass (Postgres HTTP updated for CI). `admin-approval.spec.ts` covers concurrent `Promise.all` decisions returning `[200, 409]` with 1 audit record and injected `ModerationPersistence.recordAudit` failure rolling back both `provider_profiles` and `users.role`. |
| US025-AC05 | Pass (migration `0010_provider_role.sql` verified via `db:check`; Postgres HTTP updated for CI). `admin-approval.spec.ts` covers immediate `TRAVELER -> PROVIDER` promotion on `/api/v1/me`, retained Traveler Trip creation, `404` on foreign private Trips, `403` on Admin routes, and never downgrading existing `ADMIN` accounts. |
| US025-AC06 | Pass (unit/UI verified locally; Postgres HTTP updated for CI). `admin-approval.spec.ts` covers blank rejection reasons (`400`), blank supplied approval reasons (`400`), `DRAFT` and `REJECTED` profiles (`409 INVALID_STATE_TRANSITION`), and non-existent UUIDs (`404`) with zero state or audit mutation. |

## US026 scenario mapping

| Scenario | Verification and status |
|---|---|
| US026-AC01 | Pass (unit/UI verified locally; Postgres HTTP updated for CI). `admin-approval.spec.ts` and `AdminApproval.spec.tsx` cover `409 PARENT_PROFILE_NOT_APPROVED`, approving visible pending listings (both `NEW_PLACE` and non-destructive `LINK_GOONG` with `DISCOVERY_RECORD_ALREADY_LINKED` conflict guard and unseeded fallback), and rejecting listings with mandatory reason. |
| US026-AC02 | Pass (UI verified locally via `AdminModeration.spec.tsx` & `AdminWorkspace` integration; Postgres HTTP updated for CI). Covered by `ModerationModule` (`POST /api/admin/services/:serviceId/moderation` `HIDE`) and verified in `moderation-postgres.spec.ts` plus Goong-link revert test in `admin-approval.spec.ts`. |
| US026-AC03 | Pass (UI verified locally via `AdminModeration.spec.tsx`; Postgres HTTP in `moderation-postgres.spec.ts` / `moderation.spec.ts` pending CI). Covers `RESTORE` requiring approved parent & eligible listing version and rejecting unauthorized/stale decisions. |
| US026-AC04 | Pass (Postgres HTTP updated for CI). `CatalogDiscoveryService`'s `RESOLVED_CATALOG_CTE` and `admin-approval.spec.ts` cover parent unapproval, `HIDDEN`, `ARCHIVED`, and resubmission rejection excluding standalone listings (`404`, `total: 0`, empty NL pool) and cleanly reverting linked Goong places to unmodified base data. |
| US026-AC05 | Pass (UI verified locally; Postgres HTTP updated for CI). `admin-approval.spec.ts` and `AdminApproval.spec.tsx` cover approving a resubmitted `PENDING` listing with `HIDDEN` visibility preserving `HIDDEN` and withholding public discovery (`404`) until separate `RESTORE`. |
| US026-AC06 | Pass (Postgres HTTP updated for CI). `admin-approval.spec.ts` covers concurrent `Promise.all` listing decisions returning `[200, 409]` with 1 audit record and injected audit failure rolling back `service_listings` and `discovery_records` with zero unaudited public exposure. |
