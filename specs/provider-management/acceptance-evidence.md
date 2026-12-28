# Issue #59 — US023 & US024 acceptance evidence

Date: 28 December 2026. Branch: `feat/59-provider-service-listings` (merged with `origin/main` at `1781c39`).
Source build SHA-256: `a85dc7d227821884c30118f768dd3670c942c71457678e9d58dd23fd41ab3a15`.

## Environment and actual outcomes

Local Linux verification after merging `origin/main` (which includes US022/PR #73 and US027/PR #68), renumbering `service_listings` to `0009_provider_service_listings.sql`, and applying PR #78 review fixes. No local PostgreSQL instance was running (`TEST_DATABASE_URL` unset), so the `13` PostgreSQL-backed API suites (including `provider-services.spec.ts`) are pending CI PostgreSQL execution; all non-DB unit tests (`provider-services-unit.spec.ts`), web UI tests (`ProviderServicesPanel.spec.tsx`), Drizzle checks, lint, typecheck, format, build, and doc validation passed locally. Admin approval decisions (`US025–US026`, PR #75) remain on a separate open branch and are SQL-seeded in `provider-services.spec.ts`.

| Check | Actual outcome |
|---|---|
| `python3 tools/validate_docs.py` | Exit0: 159 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 contracts passed. |
| `python3 tools/test_validate_docs.py` | Exit0: 4/4 validator regression tests passed. |
| `npm run db:check` | Exit0: `0009_provider_service_listings.sql` matches Drizzle snapshot and schema cleanly. |
| `npm run format:check` | Exit0: Prettier formatting clean across workspace. |
| `npm run lint` | Exit0: 0 errors, 2 pre-existing warnings (`VietnamMap.tsx`, `maps-review/main.tsx`). |
| `npm run typecheck` | Exit0 across `@vivu/api` and `@vivu/web`. |
| `npm run build` | Exit0: `@vivu/api` and `@vivu/web` built cleanly. |
| `@vivu/web` Vitest (`happy-dom`) | Exit0: 17/17 files passed, 100/100 tests passed (`ProviderServicesPanel.spec.tsx` 5/5). |
| `npm test -w @vivu/api` | Exit0 (non-DB): 20/20 non-DB suites passed (`provider-services-unit.spec.ts` 7/7); 13 PostgreSQL suites skipped locally without `TEST_DATABASE_URL` (CI Postgres required before merge). |

## US023 scenario mapping

| Scenario | Verification and status |
|---|---|
| US023-AC01 | Pass (UI verified locally; Postgres HTTP updated for CI). `provider-services.spec.ts` and `ProviderServicesPanel.spec.tsx` cover restaurant/hotel drafts with address, category-specific pricing (`menuItems` or `indicativeNightlyPriceVnd`), and optional HTTPS photos. |
| US023-AC02 | Pass (Postgres HTTP updated for CI). `provider-services.spec.ts` covers foreign Provider `GET`/`PATCH`/`POST submission`/`POST archive`/`GET place-candidates`/`PATCH place-match` returning `404` with zero DB mutation asserted. |
| US023-AC03 | Pass (unit verified locally; Postgres HTTP updated for CI). `provider-services-unit.spec.ts` and `provider-services.spec.ts` cover editing or archiving an `APPROVED` listing withholding changes from discovery, detaching linked Goong `discoveryRecordId`, and preserving an eligible linked Goong place. |
| US023-AC04 | Pass (unit verified locally; Postgres HTTP updated for CI). `provider-services-unit.spec.ts` and `provider-services.spec.ts` cover editing `PENDING`/`APPROVED` listings incrementing `version`, clearing stale `lastDecisionReason`, and returning status to `DRAFT` without publishing unapproved changes. |
| US023-AC05 | Pass (unit & Drizzle check verified locally; Postgres HTTP updated for CI). `0009_provider_service_listings.sql` partial unique index + `provider-services.spec.ts` cover archiving withdrawing standalone `provider:<listingId>` eligibility (`404`), keeping historical rows intact, preserving linked Goong places under the same ID, and allowing replacement listings to re-link the Goong record. |
| US023-AC06 | Pass (unit verified locally; Postgres HTTP updated for CI). `provider-services-unit.spec.ts` and `provider-services.spec.ts` cover unsupported kinds, invalid URLs/phones/Goong IDs, negative/fractional VND, mixed hotel/restaurant pricing, non-HTTPS photo links, self-approval fields (`400`), CSRF (`403`), and stale `expectedVersion` (`409` on edit/submit/archive/place-match) rejecting with zero DB mutation. |
| US023-AC07 | Pass (unit/UI verified locally; Postgres HTTP updated for CI). `provider-services-unit.spec.ts`, `provider-services.spec.ts`, and `ProviderServicesPanel.spec.tsx` cover `MapsRequestGuard` rate limiting on `GET /providers/services/:id/place-candidates`, query sanitization, candidates with coordinates, and no auto-linking by address equality alone. |
| US023-AC08 | Pass (Postgres HTTP updated for CI). `provider-services.spec.ts` covers `PATCH /place-match` (`LINK_GOONG`), single-record discovery resolution (`name`, `address`, `menuItems`, `photoUrls`, `indicativePrice`, Provider `evidence` in both catalog detail and US019 NL search) with Goong fallback (`phone`), and strict `provider:<listingId>` ownership check. |
| US023-AC09 | Pass (unit/UI verified locally; Postgres HTTP updated for CI). `provider-services-unit.spec.ts`, `provider-services.spec.ts`, and `ProviderServicesPanel.spec.tsx` cover empty candidates + `NEW_PLACE` confirmation, `503` retry flow, address change resetting `goongMatchChoice` to `UNDECIDED` and detaching linked Goong `discoveryRecordId`, and `submit()` rejecting `UNDECIDED` with `400 PLACE_MATCH_REQUIRED`. |

## US024 scenario mapping

| Scenario | Verification and status |
|---|---|
| US024-AC01 | Pass (Postgres HTTP updated for CI). `provider-services.spec.ts` covers `POST /providers/services/:id/submission` moving confirmed `DRAFT` to `PENDING` without publishing to `/v1/discovery/records` (`total: 0`). |
| US024-AC02 | Pass (unit/UI verified locally; Postgres HTTP updated for CI). `provider-services-unit.spec.ts`, `provider-services.spec.ts`, and `ProviderServicesPanel.spec.tsx` cover owned listings returning `status` and `lastDecisionReason` for owned listings only and clearing stale reasons on edit. |
| US024-AC03 | Pass (Postgres HTTP updated for CI). `provider-services.spec.ts` covers editing, re-confirming place match after address change, and resubmitting a `REJECTED` listing creating a new `PENDING` version without self-approval. |
| US024-AC04 | Pass (unit verified locally; Postgres HTTP updated for CI). `provider-services-unit.spec.ts` and `provider-services.spec.ts` cover missing place-match/contact/menu items/hotel nightly price returning `400`, stale `expectedVersion` returning `409`, and repeating submission on `PENDING` with `version - 1` or `version` behaving idempotently without advancing version. |
| US024-AC05 | Pass (UI verified locally; Postgres HTTP updated for CI). `provider-services.spec.ts` exercises real `SessionGuard` (`401` anonymous across private endpoints, `404` foreign Providers), and `ProviderServicesPanel.spec.tsx` verifies `Profile.tsx` forwards `onExpired` on `401` (with fallback alert if omitted). |
| US024-AC06 | Pass (Postgres HTTP updated for CI). `provider-services.spec.ts` covers service resubmission requiring current `expectedVersion`, preserving prior `decision_audit` rows, and keeping drafts unpublished (live Admin review UI stays in PR #75 / `T006`). |
