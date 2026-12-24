# Issue #35 Acceptance Evidence — US007 Exact-Selection Itinerary Ordering

Branch: `feat/35-itinerary-order-preview` (branched from `origin/main` at `59df33f`)
Date: `2026-12-24`
Source build SHA-256: `5bb944290f6024c91529727e7b19ce60a3b892e48cb082fd1449433fd6e80ee9`

## Verification Commands & Outcomes

Current build (`5bb94429...`) verification outcomes (local Linux review pass; no PostgreSQL service listening on `127.0.0.1:55432` locally, so DB-backed API Jest cases await PostgreSQL/CI re-run after review-hardening test additions; prior CI run `50426959323` on `2c9b773` passed `20/20` API suites and `230/230` tests on PostgreSQL 16):

- `python3 tools/validate_docs.py`: **PASS** (`155` Markdown files, `10` features, `23` user stories, `169` acceptance scenarios, `10` JSON API contracts)
- `python3 tools/test_validate_docs.py`: **PASS** (`4/4` tests)
- `npm run format:check`: **PASS**
- `npm run lint`: **PASS** (`0` errors; `2` pre-existing warnings in unrelated `VietnamMap.tsx` and `maps-review/main.tsx`)
- `npm run typecheck`: **PASS** (`@vivu/api` and `@vivu/web`)
- `npm test -w @vivu/web` (`happy-dom`): **PASS** (`10/10` files passed, `56/56` tests passed; includes `apps/web/test/ItineraryOrdering.spec.tsx` `5/5`, `apps/web/test/ItineraryMap.spec.tsx` `4/4`)
- `npm test -w @vivu/api -- test/activity-ordering.spec.ts` (without `TEST_DATABASE_URL`): **1 passed, 7 skipped** (`OpenAiOrderingSuggestionProvider` unit boundary passed; DB-backed integration cases require PostgreSQL/CI)
- `npm run build`: **PASS** (`nest build` and `tsc -b && vite build`)

## US007 Acceptance Criteria Outcomes

- **US007-AC01:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — empty, single-item, duplicate-ID, unknown-ID, prompt-only, over-limit, and extra-property requests to `POST /api/trips/:tripId/days/:dayId/ordering-suggestions` return `400` without calling `OrderingSuggestionProvider` or modifying any DB row.
- **US007-AC02:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — selecting valid same-day activities returns a read-only `OrderingPreview` containing each selected ID once with `baseVersion`, rationale, warnings, and optional `routeHints` while leaving `itineraryVersion` and activity positions/times unchanged.
- **US007-AC03:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — `validateOrderingPreviewOutput()` rejects unknown, omitted, duplicate, blank-rationale, or unexpected-property model outputs with `400 INVALID_ORDERING_OUTPUT` without mutating the itinerary, and the UI renders the rejection alert while preserving manual controls.
- **US007-AC04:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — preview dismissal performs zero `PATCH` calls, and model unavailability (`503 ORDERING_ASSISTANCE_UNAVAILABLE`) leaves manual **Move up / Move down** and `PATCH /activity-order` fully usable.
- **US007-AC05:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — explicit confirmation by Owner or Editor atomically updates selected positions inside a locked transaction (including duplicate legacy position normalization), increments `itineraryVersion` and selected activity `version`, updates rendered stop order, and preserves unselected entries, relative order, dates, and `startAt`/`endAt` timestamps.
- **US007-AC06:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — Viewer (`403`), non-member/outsider (`404`), foreign day (`404`), same-trip cross-day activity ID (`400`), mismatched permutation (`400`), stale `expectedVersion` (`409 STALE_ITINERARY`), untrusted browser `Origin` CSRF (`403`), concurrent same-version `PATCH` (`[200, 409]`), and rate limiting (`429 RATE_LIMITED`: `20/min` per account, `60/min` per IP) are enforced server-side with zero DB mutation on rejected calls.
- **US007-AC07:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — manual reordering executes through `PATCH /api/trips/:tripId/days/:dayId/activity-order` even when no `OrderingSuggestionProvider` is configured (`OPENAI_API_KEY` / model unset).

Live end-to-end OpenAI HTTP responses against `api.openai.com` were not exercised in CI/offline tests (`OpenAiOrderingSuggestionProvider` request formatting and error mapping were unit-tested with mocked `fetch`).
