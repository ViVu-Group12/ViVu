# Issue #33 PR acceptance evidence (local review fixes)

> Note: Feature-local outcomes are now recorded in [US009 evidence](../specs/service-discovery/acceptance-evidence.md) and [US020 evidence](../specs/discovery-and-external-contact/acceptance-evidence.md). Story status and the local-food contract are updated. US009 remains Partial against approved Provider/shared-search requirements; US020 remains Partial at the real telephone-handler boundary. This PR summary is not full-story release sign-off.

Verified locally on 12 December 2026 against an isolated PostgreSQL 18 cluster (`127.0.0.1`, temporary credentials, shut down after verification) seeded with six manually curated catalog records using UUID primary keys (`apps/api/scripts/catalog-places.json`). The seed reads a local file and performs no network requests. Browser acceptance ran via Playwright (`tests/browser/discovery-catalog.spec.ts` and `tests/browser/create-trip.spec.ts`) in UTC timezone with Goong map tiles and external venue navigation mocked at the browser boundary so no paid external API calls occurred. The separately labeled demo examples remain excluded from catalog counts.

## Observed local checks (current scope)

| Area | Local result | Evidence |
|---|---|---|
| Authenticated catalog & guest denial | Pass | Missing, invalid, expired, and revoked sessions return HTTP `401` across `/api/v1/discovery/{records,regions,:recordId,:recordId/contacts}` before IP rate-limit or DB work. Standalone guest `/discover` page and guest links are removed; visiting `/discover` unauthenticated shows sign-in. Destinations keeps its current UI without a `/discover` link. |
| US009-AC01 (signed-in catalog, provenance, eligibility) | Local Pass (Provider requirements pending) | Signed-in catalog returned six eligible UUID records across four kinds. Browser in UTC displayed the fine arts museum's official tourism source (`danangfantasticity.com`) and Vietnam published date `22/01/2026`. API tests confirmed valid-UUID `eligible=false` records return `404` on both detail and contacts, DB constraints reject non-HTTP(S) `source_url` and blank `region`/`provider_id`, unsafe-host stored rows (`*.localhost`) are excluded before counts, pagination, regions, detail, and contacts, and `DiscoveryService.list()` executes both read queries inside a `REPEATABLE READ, READ ONLY` transaction so concurrent updates between reads cannot mix snapshot counts with mutated/hidden/invalid rows. |
| US009-AC02 (manual filters & pagination) | Local Pass | Pagination returned 4 of 6 records on page 1 and 2 of 6 on page 2 with no duplicate items. Selecting `Đà Nẵng`, `Destination`, and max price `60000` returned 2 museums in both API and browser. Blank `excludedAllergens` whitespace is ignored; explicit allergen exclusions return `0` matches with an explicit unknown-evidence notice. |
| US009-AC03 (explicit unknown states) | Local Pass | InterContinental Danang Sun Peninsula Resort details displayed `Unknown` for price, rating, and source date, and `No information available` for ingredients and cross-contact. |
| US020-AC01–AC04 (external contacts, boundary checks) | Partial (AC03 device-handler invocation unverified) | Resort details rendered safe HTTPS website (`target="_blank"`, `rel="noopener noreferrer"`) and normalized `tel:+842363938888` links. Clicking the website link opened the intercepted venue URL in a new tab with zero ViVu API writes; `tel:` target was verified at the browser boundary without invoking a physical handset dialer. Fine arts museum displayed separate missing-channel notices (`No verified website.` / `No verified phone number.`) with neither link exposed. |

## Reproduce locally

1. Apply migrations (`npm run db:migrate`), then run `npm run catalog:seed -w @vivu/api`.
2. Sign in as a verified Traveler, open **Explore**, expand the places panel, and open **Filters & place details**.
3. Page through the catalog, filter by `Đà Nẵng`, `Destination`, and `60000` VND, inspect `Bảo tàng Mỹ thuật Đà Nẵng` (source date `22/01/2026` and missing contact states), then clear filters and inspect `InterContinental Danang Sun Peninsula Resort` (unknown facts and verified external links).

## Automated checks recorded

- `npm run verify` (with isolated PostgreSQL 18 `TEST_DATABASE_URL`, temporary 48-char `AUTH_SECRET`, and `MAIL_MODE=preview`, shut down in `finally`): Pass
  - `python3 tools/validate_docs.py`: Pass (124 Markdown files, 8 features, 17 active user stories, 116 acceptance scenarios, 8 JSON API contracts).
  - `npm run lint`: Pass (0 errors; 2 pre-existing warnings in `VietnamMap.tsx` and `maps-review/main.tsx`).
  - `npm run typecheck`: Pass across `@vivu/api` and `@vivu/web`.
  - `@vivu/api` Jest: 17 suites passed, 187 tests passed, 0 failed, 0 skipped (including 6 new PostgreSQL snapshot-consistency interleaving regression tests covering hidden/renamed record, region mismatch, price limit mismatch, invalid `source_url`, combined mutation, and pagination slice stability; red/green verified against pre-fix code: 6 failed before fix -> 6 passed after fix).
  - `@vivu/web` Vitest: 7 suites passed, 43 tests passed, 0 failed, 0 skipped.
- `npm exec -w @vivu/api -- drizzle-kit check`: Pass (prior check; schema, `0003_discovery_catalog.sql`, and `meta/0003_snapshot.json` aligned).
- `npm run db:migrate` + `npm run catalog:seed -w @vivu/api` (2 runs / replay) against disposable PostgreSQL 18 DB: Pass (prior check; 6 rows after replay).
- `npm run build`: Pass (`nest build` and `tsc -b && vite build`).
- Playwright browser acceptance against isolated PostgreSQL 18 (`BROWSER_DATABASE_URL`, prior run with temporary Vite allowlist restored after run):
  - `npx playwright test tests/browser/discovery-catalog.spec.ts`: 2 passed, 0 failed, 0 skipped.
  - `npx playwright test tests/browser/create-trip.spec.ts`: 11 passed, 0 failed, 0 skipped.

## Known remaining limitations

- `DiscoveryService.list()` still loads matching `(id, source_url)` pairs per page request before slicing in memory because `safeWebsite()` enforces full WHATWG URL parsing and private/loopback/localhost host exclusion in Node.js, whereas the PostgreSQL `CHECK` constraint only validates `^https?://[^[:space:][:cntrl:]]+$`. Moving URL/host validation into SQL or persisting a validated provenance flag/canonical URL on write is deferred outside this snapshot-fix increment.

[Issue #33](https://github.com/VuxLaan156/ViVu/issues/33) ·
[Da Nang tourism catalog source](https://danangfantasticity.com/en/discovery/plan-your-da-nang-journey-2026-updated-admission-prices-for-attractions-and-tourist-sites) ·
[Official resort contacts](https://www.danang.intercontinental.com/contact-us/)
