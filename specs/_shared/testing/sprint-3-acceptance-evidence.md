# Sprint 3 Integrated Acceptance Evidence (WBS 3.10)

Date: 30 December 2026 (Asia/Ho_Chi_Minh).
WBS: Sprint 3 · WBS 3.10 (Weeks 14–15), related to [#37](https://github.com/ViVu-Group12/ViVu/issues/37) and PR [#51](https://github.com/ViVu-Group12/ViVu/pull/51).
Target build: `a2c4d8b` (based on `main` `a36d551`).
Source build SHA-256 (`python tools/identify_build.py`): `26afad765c350bf4b0276b19ccaa9abc7fde0fc4d46fa6b13c0f2391cd708214`.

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
| `python tools/validate_docs.py` | 165 Markdown files, 10 features, 24 user stories, 176 acceptance scenarios, 10 JSON API contracts | Pass |
| `npm run lint` | 0 errors | Pass |
| `npm run typecheck` | `@vivu/api` and `@vivu/web` (`tsc --noEmit`) clean | Pass |
| `npm run db:check` | `drizzle-kit check` matched schema, snapshot, and migrations | Pass |
| `npm test -w @vivu/api` (PostgreSQL) | 34/34 suites passed, 356/356 tests passed, 0 skipped (84.013s) | Pass |
| `npm test -w @vivu/web` (`happy-dom`) | 19/19 files passed, 121/121 tests passed, 0 skipped (7.13s) | Pass |
| `npm run test:e2e` (Playwright browser) | Not executed in this WBS 3.10 run | Not Run |
| Live third-party vendors (Gmail, Google Sign-In, OpenAI, Goong/Google Places, device `tel:`) | Mocked or local preview used in automated suites; live vendor certification pending | Pending |

## Integrated Sprint 3 & Regression Scenario Matrix

| Area / Story | Scenarios | Automated Suites Executed | Actual Result | Notes / Feature Evidence |
|---|---|---|---|---|
| **Trip membership & permissions** (`US013–US014`, #53/#62) | `US013-AC01–AC04`, `US014-AC01–AC05` | `collaboration.spec.ts` (PG), `Collaboration.spec.tsx` (6/6) | Pass (API + Web) | Email-bound 6-char codes, Owner/Editor/Viewer enforcement, sole-Owner `409`, deactivation preserves `member.id` & revokes invites. Browser E2E Not Run. See [collaborative-planning evidence](../../collaborative-planning/acceptance-evidence.md). |
| **Budgets & VND reconciliation** (`US015–US016`, #54) | `US015-AC01–AC04`, `US016-AC01–AC05` | `expenses.spec.ts` (PG), `TripExpensesPanel.spec.tsx` (5/5) | Pass (API + Web) | Exact BigInt VND allocation (`100000/3`, `2/3`), `groupNet === "0"` across pages, Owner-only financial writes (`403`), stale budget version (`409`), deactivated historical participants preserved. See [budget-expense evidence](../../budget-expense-management/acceptance-evidence.md). |
| **Optional reviews, private uploads & ratings** (`US017–US018`, #55) | `US017-AC01–AC10`, `US018-AC01–AC08` | `reviews.spec.ts` (PG), `reviews-http.spec.ts`, `Reviews.spec.tsx` (10/10) | Pass (API + Web) | Attachment-free reviews, EXIF-stripped public photos vs private receipts (`404` even for Admin pending OP20), mean/count recalculation on hide/restore (`US018-AC06–AC08`). See [review-rating evidence](../../review-rating/acceptance-evidence.md). |
| **Evidence-linked review summaries** (`US021`, #56) | `US021-AC01–AC17` | `review-summary.spec.ts`, `review-summary-http.spec.ts`, `openai-review-summary.spec.ts`, `ReviewSummaryPanel.spec.tsx` (8/8) | Pass (API + Web, mocked LLM) | Positive/negative highlights, source grounding, injection/unverifiable-reference rejection, cache/version invalidation on moderation. Live LLM vendor unverified. |
| **Provider profile & owned listings** (`US022–US024`, #57/#59) | `US022-AC01–AC06`, `US023-AC01–AC09`, `US024-AC01–AC06` | `provider-profile.spec.ts` (PG), `provider-profile-http.spec.ts`, `provider-services.spec.ts` (PG), `provider-services-unit.spec.ts`, `provider-profile.spec.tsx` (2/2), `ProviderServicesPanel.spec.tsx` (5/5) | Pass (API + Web) | Two-owner isolation (`404`), unapproved drafts stay private, stale `expectedVersion` (`409`), Goong place-match confirmation, archive withdraws standalone discovery while preserving linked Goong places. See [provider-management evidence](../../provider-management/acceptance-evidence.md). |
| **Admin approval & content moderation** (`US025–US027`, #60/#61/#58) | `US025-AC01–AC06`, `US026-AC01–AC06`, `US027-AC01–AC06` | `admin-approval.spec.ts` (PG), `moderation.spec.ts`, `moderation-postgres.spec.ts` (PG), `AdminApproval.spec.tsx` (9/9), `AdminModeration.spec.tsx` (8/8) | Pass (API + Web) | Non-Admin denial (`401`/`403`), concurrent `[200, 409]` stale version checks, atomic `TRAVELER -> PROVIDER` promotion and audit rollback on injected failure, `HIDDEN` preservation across resubmission, review hide/restore aggregate refresh. See [admin-moderation evidence](../../admin-moderation/acceptance-evidence.md). |
| **Traveler accounts & sessions regression** (`US001–US002`) | `US001-AC01–AC10`, `US002-AC01–AC10` | `accounts-*.spec.ts` (11 suites incl. PG), `App.spec.tsx` (6/6) | Pass (API + Web) | Verified email-first registration, session revocation, CSRF, rate limiting, and migration replay. Live Gmail/Google OAuth pending. See [user-management evidence](../../user-management/acceptance-evidence.md). |
| **Trip, Activity, ordering & routes regression** (`US003–US007`, `US028`) | `US003–US007`, `US028-AC01–AC07` | `trips.service.spec.ts`, `activities.spec.ts` (PG), `activity-ordering.spec.ts`, `maps.spec.ts`, `maps-http.spec.ts`, `Trips.spec.tsx` (7/7), `ItineraryMap.spec.tsx` (6/6), `ItineraryOrdering.spec.tsx` (5/5), `ItineraryRoutes.spec.ts` (10/10), `Navigation.spec.tsx` (8/8), `VietnamMap.spec.tsx` (11/11) | Pass (API + Web) | Private Trip CRUD, overlap confirmation, exact-selection ordering preview/apply, stale-version conflict, and saved road legs. See [scheduling evidence](../../trip-itinerary-management/acceptance-evidence.md) and [route evidence](../../trip-itinerary-management/route-acceptance-evidence.md). |
| **Discovery & external contact regression** (`US009`, `US019`, `US020`) | `US009-AC01–AC08`, `US019-AC01–AC09`, `US020-AC01–AC04` | `catalog-discovery.spec.ts` (PG), `discovery.spec.ts` (PG), `discovery-http.spec.ts`, `Discovery.spec.tsx` (5/5), `explore-catalog.spec.tsx` (5/5), `explore-shared-discovery.spec.tsx` (3/3) | Pass (API + Web, mocked providers) | Manual filters/pagination, allergy exclusion & unknown-evidence preservation, model outage fallback, safe external contact links. Live LLM/Places and device `tel:` handler remain pending. See [service-discovery evidence](../../service-discovery/acceptance-evidence.md) and [discovery/contact evidence](../../discovery-and-external-contact/acceptance-evidence.md). |

## Defects, Risks, and Open Release Gates

- **Automated defects observed in this run:** None (0 failed tests across 356 API tests and 121 Web tests).
- **Not-run / pending verification before release sign-off:**
  - Full Playwright browser E2E suite (`npm run test:e2e`) was not executed in this pass and should be run against the target release candidate with PostgreSQL and live dev servers.
  - Live external provider checks (Gmail SMTP, Google Sign-In, OpenAI, Goong/Google Places, and real device `tel:` handler) remain pending vendor configuration.
  - Policy decision gates `OP08–OP10`, `OP13`, `OP15`, and `OP17–OP20` remain tracked in [open points](../business/open-points.md).
- **Non-blocking UI polish follow-up:**
  - Raw Markdown (`**bold**`) in `LOCAL KNOWLEDGE` excerpts is rendered as plain text in `apps/web/src/discovery/Discovery.tsx` (observed during manual review; non-blocking for data integrity/security).
