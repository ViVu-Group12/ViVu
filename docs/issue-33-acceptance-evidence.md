# Issue #33 PR acceptance evidence (local review fixes)

> Note: Feature-local outcomes are recorded in [US009 evidence](../specs/service-discovery/acceptance-evidence.md) and [US019/US020 evidence](../specs/discovery-and-external-contact/acceptance-evidence.md). This branch now integrates `main` (including PR #47 US019, PR #51, PR #70, and PR #71 signed-in/shared Explore requirements). US009 remains Partial against approved Provider requirements (`US009-AC04–AC08`); US019 remains Partial with mocked providers/LLM; US020 remains Partial at the real device telephone-handler boundary. This PR summary is not full-story release sign-off.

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

- Post-merge source build SHA-256 (`python tools/identify_build.py`): `8089b91ef2015ca5cf6ff029585815e7913f8bd53041473cbc1da8faea035864`.
- `npm run verify` (with isolated PostgreSQL 18 `fe12ce3f`, `TEST_DATABASE_URL`, temporary 48-char `AUTH_SECRET`, and `MAIL_MODE=preview`, shut down cleanly in `finally` with `exit 0`): Pass
  - `python3 tools/validate_docs.py`: Pass (155 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 JSON API contracts).
  - `npm run lint`: Pass (0 errors; 2 pre-existing warnings in `VietnamMap.tsx` and `maps-review/main.tsx`).
  - `npm run typecheck`: Pass across `@vivu/api` and `@vivu/web`.
  - `@vivu/api` Jest: 19 suites passed, 223 tests passed, 0 failed, 0 skipped (preserves all 17 catalog/snapshot/migration tests in `catalog-discovery.spec.ts`, US019 + shared catalog/dedup tests in `discovery.spec.ts`, and `401` signed-in boundary tests in `discovery-http.spec.ts`).
  - `@vivu/web` Vitest: 9 files passed, 51 tests passed, 0 failed, 0 skipped (including `explore-shared-discovery.spec.tsx` shared AI/manual controls, stale-response, clarification, and failure fallback regressions).
- `npm exec -w @vivu/api -- drizzle-kit check`: Pass.
- `npm run build`: Pass (`nest build` and `tsc -b && vite build`).
- Playwright browser acceptance against isolated PostgreSQL 18 (`BROWSER_DATABASE_URL`, mocked Goong tiles/external venue links, ignored local Vite allowlist):
  - `tests/browser/discovery-catalog.spec.ts` + `tests/browser/create-trip.spec.ts`: 14 passed, 0 failed, 0 skipped.
- `npm run format:check -- --end-of-line auto` & `git diff --check`: Pass (`npm run format:check` default flags 146 pre-existing CRLF-only files).

## Known remaining limitations

- `CatalogDiscoveryService.list()` still loads matching `(id, source_url)` pairs per page request before slicing in memory because `safeWebsite()` enforces full WHATWG URL parsing and private/loopback/localhost host exclusion in Node.js, whereas the PostgreSQL `CHECK` constraint only validates `^https?://[^[:space:][:cntrl:]]+$`. Moving URL/host validation into SQL or persisting a validated provenance flag/canonical URL on write is deferred outside this increment.
- Approved Provider publication/moderation/Goong match confirmation (`US009-AC04–AC08`), live OpenAI / Google Places calls, and real device telephone-handler invocation (`US020-AC03`) remain pending/unverified.

[Issue #33](https://github.com/VuxLaan156/ViVu/issues/33) ·
[Da Nang tourism catalog source](https://danangfantasticity.com/en/discovery/plan-your-da-nang-journey-2026-updated-admission-prices-for-attractions-and-tourist-sites) ·
[Official resort contacts](https://www.danang.intercontinental.com/contact-us/)
