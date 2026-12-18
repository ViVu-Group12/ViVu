# Issue #35 Acceptance Evidence — US007 Exact-Selection Itinerary Ordering

Branch: `feat/35-itinerary-order-preview` (branched from `origin/main` at `59df33f`)

## Verification Commands & Outcomes

All checks below ran in `C:\Users\Lan\Documents\Github\ViVu-tasks\feat-35-itinerary-order-preview` against an isolated disposable PostgreSQL 18 cluster (`TEST_DATABASE_URL` configured, `MAIL_MODE=preview`), which was stopped and deleted after execution:

- `python tools/validate_docs.py`: **PASS** (`155` Markdown files, `10` features, `23` user stories, `169` acceptance scenarios, `10` JSON API contracts)
- `npm run lint`: **PASS** (`0` errors; `2` pre-existing warnings in unrelated `VietnamMap.tsx` and `maps-review/main.tsx`)
- `npm run typecheck`: **PASS** (`@vivu/api` and `@vivu/web`)
- `npm test -w @vivu/api`: **PASS** (`20/20` suites passed, `230/230` tests passed, `0` skipped; includes `apps/api/test/activity-ordering.spec.ts` and `apps/api/test/activities.spec.ts`)
- `@vivu/web` Vitest (`happy-dom`): **PASS** (`10/10` files passed, `54/54` tests passed; includes `apps/web/test/ItineraryOrdering.spec.tsx` `3/3`, `apps/web/test/ItineraryMap.spec.tsx` `4/4`)
- `npm run build`: **PASS** (`nest build` and `tsc -b && vite build`)

## US007 Acceptance Criteria Outcomes

- **US007-AC01:** Verified in `activity-ordering.spec.ts` — empty, single-item, duplicate-ID, unknown-ID, and extra-property requests to `POST /api/trips/:tripId/days/:dayId/ordering-suggestions` return `400` without calling `OrderingSuggestionProvider` or modifying any DB row.
- **US007-AC02:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — selecting valid same-day activities returns a read-only `OrderingPreview` containing each selected ID once with `baseVersion`, rationale, warnings, and optional `routeHints` while leaving `itineraryVersion` and activity positions/times unchanged.
- **US007-AC03:** Verified in `activity-ordering.spec.ts` — `validateOrderingPreviewOutput()` rejects unknown, omitted, duplicate, blank-rationale, or unexpected-property model outputs with `400 INVALID_ORDERING_OUTPUT` without mutating the itinerary.
- **US007-AC04:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — preview dismissal performs zero `PATCH` calls, and model unavailability (`503 ORDERING_ASSISTANCE_UNAVAILABLE`) leaves manual **Move up / Move down** and `PATCH /activity-order` fully usable.
- **US007-AC05:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — explicit confirmation by Owner or Editor atomically updates selected positions inside a locked transaction, increments `itineraryVersion` and selected activity `version`, and preserves unselected entries, relative order, dates, and `startAt`/`endAt` timestamps.
- **US007-AC06:** Verified in `activity-ordering.spec.ts` — Viewer (`403`), non-member/outsider (`404`), foreign day (`404`), mismatched permutation (`400`), stale `expectedVersion` (`409 STALE_ITINERARY`), untrusted browser `Origin` CSRF (`403`), concurrent same-version `PATCH` (`[200, 409]`), and per-account rate limiting (`429 RATE_LIMITED` after 20 requests/min) are all enforced server-side.
- **US007-AC07:** Verified in `activity-ordering.spec.ts` and `ItineraryOrdering.spec.tsx` — manual reordering executes through `PATCH /api/trips/:tripId/days/:dayId/activity-order` even when no `OrderingSuggestionProvider` is configured (`OPENAI_API_KEY` / model unset).

Live end-to-end OpenAI HTTP responses against `api.openai.com` were not exercised in CI/offline tests (`OpenAiOrderingSuggestionProvider` request formatting and error mapping were unit-tested with mocked `fetch`).
