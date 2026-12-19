# Issue #59 — US023 & US024 local acceptance evidence

Date: 19 December 2026 (Asia/Saigon). Branch: `feat/59-provider-service-listings`.
Source build SHA-256: `1f1d82cb61b153fa8c126459966e92b3e574232a3acbcfe6652b1691f3a72e18`.

## Environment and actual outcomes

Windows, isolated disposable PostgreSQL 18 cluster (`MAIL_MODE=preview`, stopped and deleted in `finally`), mocked `PLACE_MATCH_LOOKUP` for offline Goong candidate lookup. `provider_profiles` and Admin decision states were SQL-seeded in tests because US022 (PR #73) and US025–US027 (PR #75) live on separate unmerged branches.

| Check | Actual outcome |
|---|---|
| `python tools/validate_docs.py` | Exit0: 155 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 contracts passed. |
| `npm exec -w @vivu/api -- drizzle-kit check` | Exit0: `0004_provider_service_listings.sql` matches Drizzle snapshot and schema cleanly. |
| `npm run lint` | Exit0: 0 errors, 2 pre-existing warnings (`VietnamMap.tsx`, `maps-review/main.tsx`). |
| `npm run typecheck` | Exit0 across `@vivu/api` and `@vivu/web`. |
| `npm run build` | Exit0: `@vivu/api` and `@vivu/web` built cleanly. |
| `@vivu/web` Vitest (`happy-dom`) | Exit0: 10/10 files passed, 54/54 tests passed (`ProviderServicesPanel.spec.tsx` 3/3). |
| `npm test -w @vivu/api` | Exit0: 20/20 suites passed, 227/227 tests passed, 0 skipped on isolated PostgreSQL 18. |

## US023 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US023-AC01 | Pass. `provider-services.spec.ts` and `ProviderServicesPanel.spec.tsx` verified restaurant/hotel drafts save with address, category-specific pricing (`menuItems` or `indicativeNightlyPriceVnd`), and optional HTTPS photos. |
| US023-AC02 | Pass. `provider-services.spec.ts` verified private `GET`/`PATCH`/`POST submission`/`POST archive` return `404` to other Providers with zero writes. |
| US023-AC03 | Pass. `provider-services.spec.ts` verified editing or archiving an `APPROVED` listing withholds changes from public discovery while preserving an eligible linked Goong place. |
| US023-AC04 | Pass. `provider-services.spec.ts` verified editing a `PENDING` or `APPROVED` service increments `version` and resets status to `DRAFT` without publishing unapproved changes. |
| US023-AC05 | Pass. `provider-services.spec.ts` verified archiving removes standalone `provider:*` eligibility (`404` in discovery) while keeping historical rows intact and keeping linked Goong places active under the same ID. |
| US023-AC06 | Pass. `provider-services.spec.ts` verified unsupported kinds, invalid URLs/phones, negative/fractional VND, mixed hotel/restaurant pricing, non-HTTPS photo links, self-approval fields (`400`), CSRF (`403`), and stale `expectedVersion` (`409`) reject cleanly. |
| US023-AC07 | Pass. `provider-services.spec.ts` and `ProviderServicesPanel.spec.tsx` verified `GET /providers/services/:id/place-candidates` presents candidates with coordinates and never links by address equality alone. |
| US023-AC08 | Pass. `provider-services.spec.ts` verified `PATCH /place-match` (`LINK_GOONG`), single-record discovery resolution (`name`, `address`, `menuItems`, `photoUrls`, `indicativePrice`, Provider `evidence`) with Goong fallback (`phone`). |
| US023-AC09 | Pass. `provider-services.spec.ts` and `ProviderServicesPanel.spec.tsx` verified `NEW_PLACE`, `503` retry flow, and address changes resetting `goongMatchChoice` to `UNDECIDED` and detaching linked Goong `discoveryRecordId`. |

## US024 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US024-AC01 | Pass. `provider-services.spec.ts` verified `POST /providers/services/:id/submission` moves `DRAFT` to `PENDING` without publishing to `/v1/discovery/records` (`total: 0`). |
| US024-AC02 | Pass. `provider-services.spec.ts` and `ProviderServicesPanel.spec.tsx` verified owned listings return `status` and `lastDecisionReason` for owned listings only. |
| US024-AC03 | Pass. `provider-services.spec.ts` verified editing and resubmitting a `REJECTED` listing creates a new `PENDING` version without self-approval. |
| US024-AC04 | Pass. `provider-services.spec.ts` verified missing contact/menu items/hotel nightly price return `400`, stale `expectedVersion` returns `409`, and repeating submission on `PENDING` is idempotent without advancing version. |
| US024-AC05 | Pass. `provider-services.spec.ts` verified foreign Providers receive `404` on rejected listing status/reason and unauthenticated requests are guarded by `SessionGuard`. |
| US024-AC06 | Pass. `provider-services.spec.ts` verified service resubmission requires current `expectedVersion` without publishing drafts (profile resubmission and live Admin audit integration stay in PR #73 / PR #75). |
