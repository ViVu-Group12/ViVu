# Sprint 3 Integrated Acceptance Evidence (WBS 3.10)

Date: 30 December 2026 (Asia/Ho_Chi_Minh).
WBS: Sprint 3 · WBS 3.10 (Weeks 14–15), related to [#37](https://github.com/ViVu-Group12/ViVu/issues/37) and PR [#51](https://github.com/ViVu-Group12/ViVu/pull/51).
Target build: `a2c4d8b` (based on `main` `a36d551`) plus WBS 3.10 test additions.
Source build SHA-256 (`python tools/identify_build.py`): `5334d49f7328268f47ba99bb156c7d2250cc8f9876886dee4f2e19ef5ed765b6`.

## Verified Current Repository Paths

The original WBS 3.10 issue description pinned links to an older commit (`73accdd`) on `VuxLaan156/ViVu`. All four referenced documents exist in the current `ViVu-Group12/ViVu` repository at the following relative paths:

- [Sprint 3 backlog](../../../docs/planning/sprint-3-backlog.md)
- [Agile Plan workbook](../../../docs/planning/ViVu_12_Agile_Plan.xlsx)
- [Story index](../../README.md)
- [Acceptance coverage index](acceptance-criteria.md)

## Environment and Verification Summary

- OS / Runtime: Windows, Node.js, local PostgreSQL (`127.0.0.1:55432`) with disposable isolated test databases created per Jest integration suite.
- Scope boundary: Traveler, Provider, and Admin moderation flows active (`US001–US007`, `US009`, `US013–US028`). Internal Booking, Availability Slot, checkout, and payment remain excluded.

| Check | Actual outcome | Status |
|---|---|---|
| `python tools/validate_docs.py` | 166 Markdown files, 10 features, 24 user stories, 176 acceptance scenarios, 10 JSON API contracts | Pass |
| `python tools/test_validate_docs.py` | 4/4 validator regression tests | Pass |
| `npm run lint` | 0 errors | Pass |
| `npm run typecheck` | `@vivu/api` and `@vivu/web` (`tsc --noEmit`) clean | Pass |
| `npm run build` | `@vivu/api` (`nest build`) and `@vivu/web` (`tsc -b && vite build`) built cleanly | Pass |
| `npm run db:check` | `drizzle-kit check` matched schema, snapshot, and migrations | Pass |
| `node tools/verify-ci-tests.cjs` — API Jest (PostgreSQL) | 35/35 suites passed, 359/359 tests passed, 0 failed, 0 skipped, 0 todo (80.9s) | Pass |
| `node tools/verify-ci-tests.cjs` — Web Vitest (`happy-dom`) | 19/19 files passed, 121/121 tests passed, 0 failed, 0 skipped, 0 todo (5.0s) | Pass |
| `npm run test:e2e` (Playwright browser, `vivu_browser`) | 40 passed, 0 failed, 2 pre-existing `test.fixme` skipped in `discovery-requirements.spec.ts` (1.2m) | Pass (with 2 pre-existing `fixme`) |
| Live third-party vendors (Gmail, Google Sign-In, OpenAI, Goong/Google Places, device `tel:`) | Mocked or local preview used in automated suites; live vendor certification pending | Pending |

## New WBS 3.10 Tests Added

- `apps/api/test/provider-profile-http.spec.ts`: expanded HTTP + PostgreSQL coverage across `US022-AC01..AC06`, including photo-free draft creation, CSRF `403` enforcement, foreign-owner `404` isolation, stale `expectedVersion` `409` on edit and submission, direct resubmit rejection on `REJECTED` profiles (`409`), and editing an `APPROVED` profile returning it to `DRAFT` while withholding its approved listing from public discovery (`404` detail, empty search).
- `apps/api/test/sprint3-wbs310-integration.spec.ts`: new end-to-end cross-feature integration suite on full `AppModule` + real PostgreSQL with role-separated fixtures (`owner`, `editor`, `viewer`, `outsider`, `providerA`, `providerB`, `reviewer`, `admin`):
  1. Trip membership (`US013–US014`) + Activity overlap confirmation (`US005–US006`) + VND budget/expense reconciliation (`100000 / 3` -> `33334 / 33333 / 33333`, `groupNet === "0"`) + stale budget version `409` + member deactivation revoking private reads while preserving historical shares (`US015–US016`).
  2. Provider profile & listing ownership (`404` cross-owner) + Admin-only decisions (`403` non-Admin) + parent-profile-first gate (`409`) + injected audit-failure transaction rollback (`users.role` and `provider_profiles.status` unchanged) + atomic `TRAVELER -> PROVIDER` promotion + optional reviews with EXIF-stripped consented public photo vs private PDF receipt (`404` even for Admin pending OP20) + Admin `HIDE`/`RESTORE` updating public ratings (`4.5 -> 4 -> 4.5`) and invalidating cached review summaries (`US009`, `US017–US018`, `US021–US027`).

## Integrated Sprint 3 & Regression Scenario Matrix

| Area / Story | Scenarios | Automated Suites Executed | Actual Result | Notes / Feature Evidence |
|---|---|---|---|---|
| **Trip membership & permissions** (`US013–US014`, #53/#62) | `US013-AC01–AC04`, `US014-AC01–AC05` | `collaboration.spec.ts` (PG), `sprint3-wbs310-integration.spec.ts` (PG), `Collaboration.spec.tsx` (6/6) | Pass (API + Web) | Email-bound 6-char codes, Owner/Editor/Viewer enforcement, sole-Owner `409`, deactivation preserves historical shares & revokes invites. No dedicated Playwright E2E spec yet. See [collaborative-planning evidence](../../collaborative-planning/acceptance-evidence.md). |
| **Budgets & VND reconciliation** (`US015–US016`, #54) | `US015-AC01–AC04`, `US016-AC01–AC05` | `expenses.spec.ts` (PG), `sprint3-wbs310-integration.spec.ts` (PG), `TripExpensesPanel.spec.tsx` (5/5), `tests/browser/expenses.spec.ts` (2/2) | Pass (API + Web + E2E) | Exact BigInt VND allocation, `groupNet === "0"` across pages, Owner-only financial writes (`403`), stale budget version (`409`), deactivated historical participants preserved. See [budget-expense evidence](../../budget-expense-management/acceptance-evidence.md). |
| **Optional reviews, private uploads & ratings** (`US017–US018`, #55) | `US017-AC01–AC10`, `US018-AC01–AC08` | `reviews.spec.ts` (PG), `reviews-http.spec.ts`, `sprint3-wbs310-integration.spec.ts` (PG), `Reviews.spec.tsx` (10/10) | Pass (API + Web) | Attachment-free reviews, EXIF-stripped public photos vs private receipts (`404` even for Admin pending OP20), mean/count recalculation on hide/restore (`US018-AC06–AC08`). No dedicated Playwright E2E spec yet. See [review-rating evidence](../../review-rating/acceptance-evidence.md). |
| **Evidence-linked review summaries** (`US021`, #56) | `US021-AC01–AC17` | `review-summary.spec.ts`, `review-summary-http.spec.ts` (PG), `openai-review-summary.spec.ts`, `sprint3-wbs310-integration.spec.ts` (PG), `ReviewSummaryPanel.spec.tsx` (8/8) | Pass (API + Web, mocked LLM) | Positive/negative highlights, source grounding, injection/unverifiable-reference rejection, cache/version invalidation on moderation. Live OpenAI tests gated by live env config. |
| **Provider profile & owned listings** (`US022–US024`, #57/#59) | `US022-AC01–AC06`, `US023-AC01–AC09`, `US024-AC01–AC06` | `provider-profile.spec.ts`, `provider-profile-http.spec.ts` (PG), `provider-services.spec.ts` (PG), `provider-services-unit.spec.ts`, `sprint3-wbs310-integration.spec.ts` (PG), `provider-profile.spec.tsx` (2/2), `ProviderServicesPanel.spec.tsx` (5/5) | Pass (API + Web) | Full HTTP + PostgreSQL coverage for `US022–US024`, two-owner `404` isolation, unapproved drafts stay private, stale `expectedVersion` (`409`), Goong place-match confirmation. No dedicated Playwright E2E spec yet. See [provider-management evidence](../../provider-management/acceptance-evidence.md). |
| **Admin approval & content moderation** (`US025–US027`, #60/#61/#58) | `US025-AC01–AC06`, `US026-AC01–AC06`, `US027-AC01–AC06` | `admin-approval.spec.ts` (PG), `moderation.spec.ts` (PG), `moderation-postgres.spec.ts` (PG), `sprint3-wbs310-integration.spec.ts` (PG), `AdminApproval.spec.tsx` (9/9), `AdminModeration.spec.tsx` (8/8) | Pass (API + Web) | Non-Admin denial (`401`/`403`), concurrent `[200, 409]` stale version checks, atomic `TRAVELER -> PROVIDER` promotion and audit rollback on injected failure, `HIDDEN` preservation across resubmission, review hide/restore aggregate & summary refresh. No dedicated Playwright E2E spec yet. See [admin-moderation evidence](../../admin-moderation/acceptance-evidence.md). |
| **Traveler accounts & sessions regression** (`US001–US002`) | `US001-AC01–AC10`, `US002-AC01–AC10` | `accounts-*.spec.ts` (11 suites incl. PG), `App.spec.tsx` (6/6) | Pass (API + Web) | Verified email-first registration, session revocation, CSRF, rate limiting, and migration replay. Live Gmail/Google OAuth pending. See [user-management evidence](../../user-management/acceptance-evidence.md). |
| **Trip, Activity, ordering & routes regression** (`US003–US007`, `US028`) | `US003–US007`, `US028-AC01–AC07` | `trips.service.spec.ts`, `activities.spec.ts` (PG), `activity-ordering.spec.ts`, `maps.spec.ts`, `maps-http.spec.ts`, `sprint3-wbs310-integration.spec.ts` (PG), `Trips.spec.tsx` (7/7), `ItineraryMap.spec.tsx` (6/6), `ItineraryOrdering.spec.tsx` (5/5), `ItineraryRoutes.spec.ts` (10/10), `Navigation.spec.tsx` (8/8), `VietnamMap.spec.tsx` (11/11) | Pass (API + Web) | Private Trip CRUD, overlap confirmation, exact-selection ordering preview/apply, stale-version conflict, and saved road legs. See [scheduling evidence](../../trip-itinerary-management/acceptance-evidence.md) and [route evidence](../../trip-itinerary-management/route-acceptance-evidence.md). |
| **Discovery & external contact regression** (`US009`, `US019`, `US020`) | `US009-AC01–AC08`, `US019-AC01–AC09`, `US020-AC01–AC04` | `catalog-discovery.spec.ts` (PG), `discovery.spec.ts` (PG), `discovery-http.spec.ts`, `Discovery.spec.tsx` (5/5), `explore-catalog.spec.tsx` (5/5), `explore-shared-discovery.spec.tsx` (3/3) | Pass (API + Web, mocked providers) | Manual filters/pagination, allergy exclusion & unknown-evidence preservation, model outage fallback, safe external contact links. Live LLM/Places and device `tel:` handler remain pending. See [service-discovery evidence](../../service-discovery/acceptance-evidence.md) and [discovery/contact evidence](../../discovery-and-external-contact/acceptance-evidence.md). |

## CI Configuration Audit (`.github/workflows/ci.yml` & `tools/`)

- **Fixed defect (`tools/verify-ci-tests.cjs`):** `spawnSync('npm.cmd', ...)` threw `EINVAL` on Windows with modern Node.js (CVE-2024-27980 hardening). Updated Windows invocation to use `cmd.exe /d /s /c npm.cmd ...` while preserving direct `npm` execution on Linux CI and zero `DEP0190` warnings.
- **Verified strong CI gates in `.github/workflows/ci.yml`:** Runs PostgreSQL 16 service container, `validate_docs.py`, `format:check`, `lint`, `typecheck`, `build`, `db:check`, double `db:migrate` replay, `verify-ci-tests.cjs` (0 skipped tests enforced on Jest + Vitest), Playwright E2E (`npm run test:e2e`), `test_validate_docs.py`, `identify_build.py`, and `git diff --check`.
- **Recorded CI coverage observations (follow-up candidates, non-blocking):**
  1. `npm run test:maps` and `npm run test:maps:browser` are not executed in `ci.yml`.
  2. `ci.yml` runs `npm run db:seed` (empty stub) but does not exercise `npm run catalog:seed -w @vivu/api`.
  3. Playwright `npm run test:e2e` currently skips 2 `test.fixme` cases in `tests/browser/discovery-requirements.spec.ts` and does not yet enforce 0 skipped browser tests.

## Coverage Gaps, Defects, and Open Release Gates

- **Automated defects observed in this run:** None (0 failed tests across 359 API tests, 121 Web tests, and 40 active Playwright E2E tests).
- **Playwright local env note:** `tests/browser/expenses.spec.ts`, `activities.spec.ts`, and `create-trip.spec.ts` read `process.env.BROWSER_DATABASE_URL` directly in the worker process; running locally requires exporting `BROWSER_DATABASE_URL` in the shell (CI already sets it in `.github/workflows/ci.yml`).
- **Browser E2E gap for Sprint 3:** Among Sprint 3 stories (`US013–US018`, `US021–US027`), only `US015–US016` (`tests/browser/expenses.spec.ts`) currently has a Playwright E2E spec; `US013–US014`, `US017–US018`, `US021`, `US022–US024`, and `US025–US027` are covered by PostgreSQL HTTP integration tests and Vitest UI tests, with browser E2E pending.
- **Pending external/policy verification:**
  - Live external provider checks (Gmail SMTP, Google Sign-In, OpenAI, Goong/Google Places, and real device `tel:` handler) remain pending vendor configuration.
  - Policy decision gates `OP08–OP10`, `OP13`, `OP15`, and `OP17–OP20` remain tracked in [open points](../business/open-points.md).
- **Non-blocking UI polish follow-up:**
  - Raw Markdown (`**bold**`) in `LOCAL KNOWLEDGE` excerpts renders as plain text in `apps/web/src/discovery/Discovery.tsx` (observed during manual review; non-blocking for data integrity/security).
