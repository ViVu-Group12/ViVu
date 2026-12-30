# Issue 9 daily activity acceptance evidence

Date: 3 December 2026 (Asia/Saigon). Branch: `feat/9-daily-activity-scheduling`.
Application source: commit `c80dd9c`. CI evidence verified on 6 December 2026;
the documentation-only corrections do not change the fingerprinted application files.
Source build SHA-256: `72f5346d5d6c96112c204f4dd1ff1b1331448f267fdedcd75f309fc266a10f3e`.
Reproduced from the committed LF Git-tree bytes and confirmed by the CI fingerprint
step running `python tools/identify_build.py`. Windows checkout line endings can
produce a different working-tree fingerprint. This identifier is not a Git commit ID.
See [implementation notes](implementation.md) for API and Figma sources.

## Environment and actual outcomes

Windows, Node 24.22.1, Docker PostgreSQL 16.16 (`postgres:16-alpine`) exposed on
`127.0.0.1:61285`. Development `vivu`, API-test `vivu_test` and browser
`vivu_browser` databases are separate. API tests create/remove disposable databases.
Mail and provider tests use preview/controlled fixtures; no live Gmail, Google
sign-in or live Goong provider verification is claimed by these runs.

| Check | Actual outcome |
|---|---|
| `npm run verify` | Exit0: docs validation, lint (0 errors; 2 existing warnings), both workspace typechecks, 169 API tests and 37 web tests passed. |
| No-env `npm run verify` simulation | Exit0 with root `.env` hidden and AUTH_SECRET/TEST_DATABASE_URL/DATABASE_URL unset: 72 API tests passed, 97 database-dependent tests skipped; 37 web tests passed. User environment files were not changed. |
| `npm run build` | Exit0 for API and web. |
| `npm run format:check` | Exit0. Windows CRLF files were normalized to LF; this introduced no additional Git diff paths. |
| Database browser acceptance (`npm run test:e2e`) | 35 passed using Edge and the isolated browser database. |
| Offline fixture browser acceptance (`npm run test:maps:browser`) | 3 passed against the local fixture server, including no external requests and private-path blocking. |
| `npm run test:maps` | Exit0: review-harness typecheck and 11 focused map tests passed. |
| `git diff --check` | Exit0. |

The Windows `python3` launcher was unavailable, so an ignored local shim forwarded
to installed Python. Browser runs used Edge through ignored local configurations.
Remote [CI run 47002912121](https://github.com/VuxLaan156/ViVu/actions/runs/47002912121)
passed for `c80dd9c`: 169 API, 37 web and 35 browser tests on PostgreSQL 16.16.
The job log also confirms the source fingerprint above. CI for subsequent
documentation corrections remains pending. These results do not claim deployment
or a production-database upgrade. The populated migration
upgrade fixture verifies preservation and replay separately from production data.

Review logs stay in ignored `.local/`: `pr50-review-verify.log`,
`pr50-clean-verify.log`, `pr50-review-build.log`, `pr50-review-browser.log`,
`pr50-review-format-final.log`, `pr50-fixture-browser.log` and `pr50-map-tests.log`.
Screenshots stay in ignored `test-results/`. The live map uses Goong tiles and REST
place data; offline review uses synthetic fixtures. No coordinates, ratings,
routing or travel times are fabricated for manually entered activities.

## Review regression coverage

- Anonymous/invalid sessions cannot reach live Goong calls; exhausted account/IP
  budgets return 429 before provider calls, with shared PostgreSQL counters.
- Map errors shown to users contain no environment-file/key configuration instructions.
- Future UI trip dates keep Upcoming-list scenarios independent of December 2026.
- Database activity suites skip cleanly without TEST_DATABASE_URL; map HTTP tests
  set and restore their own test AUTH_SECRET.
- Stale/error recovery remains visible in place-search mode. Discarding a stale
  draft to switch days unlocks the unaffected day.
- The two live map lookup operations and their security/errors are now specified
  in the feature OpenAPI contract; this does not implement US009 catalog discovery.

## US005 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US005-AC01 | Pass. Valid authorized activity creation persists on the local TripDay; browser save/reload. Pass. |
| US005-AC02 | Pass. Foreign TripDay receives 404 without mutation. Pass. |
| US005-AC03 | Pass. Viewer writes receive 403; inactive membership receives 404, including after an overlap warning. Inactive-member update/delete also preserve the saved day and activities. Browser Viewer UI and direct API-write rejection. Pass. |
| US005-AC04 | Pass. Equal/inverted create and update times, missing offsets and times outside the local day fail without writes. Pass. |
| US005-AC05 | Pass. Title/time/note edits persist, advance versions and preserve unrelated activities; browser edit/reload. Pass. |
| US005-AC06 | Pass. Only the selected activity is deleted; its day and other activities remain; browser reload confirms deletion. Pass. |
| US005-AC07 | Pass. Foreign-Trip update/delete returns 404 and preserves both Trips. Pass. |
| US005-AC08 | Pass. Concurrent edits accept one version; stale edit/delete cannot overwrite it. Browser retains a stale draft through reload and requires a fresh save. Pass. |

## US006 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US006-AC01 | Pass. Overlap returns `OVERLAP_CONFIRMATION_REQUIRED`; activity count/day version stay unchanged. Pass. |
| US006-AC02 | Pass. Explicit confirmation saves after current rights/version/time checks. Pass. |
| US006-AC03 | Pass. Adjacent 09:00-10:00 and 10:00-11:00 activities save without confirmation. Pass. |
| US006-AC04 | Pass. A containing interval returns OVERLAP_CONFIRMATION_REQUIRED with unchanged activity count, saved rows and day version. Pass. |
| US006-AC05 | Pass. Browser cancellation leaves the original activity and no proposed activity. Pass. |
| US006-AC06 | Pass. A committed day change invalidates the earlier confirmation with `STALE_ITINERARY`; the browser preserves draft fields and writes nothing until reload, fresh Save and renewed overlap confirmation. Pass. |
| US006-AC07 | Pass. Unchanged-time edits exclude the edited activity from self-comparison. Pass. |

## Additional regression evidence

- UTC/quarter-hour timezone conversions are browser-independent; nonexistent and
  repeated daylight-saving inputs are rejected explicitly.
- Timezone changes cannot move activities outside their local day. Accepted changes
  advance day versions. Both API regressions failed before the fix and passed afterward.
- Switching Trip hashes cannot transfer a draft. The browser regression failed
  before the keyed-component fix and passed afterward.
- Upgrade from the previous populated schema preserves the original activity,
  adds `note = null` / `version = 0`, and safely replays the journal.
- HTTP validation rejects unknown fields, malformed times, negative versions and
  invalid confirmation types. Viewer UI restrictions are also enforced by the API.

## Review scope and reproduction

Issue #9 includes the authorized Goong map integration, restored Figma traveler
interface, offline map review harness and configurable Docker PostgreSQL port.
This does not complete US009's catalog/manual-filter acceptance; category controls
remain disabled and the discovery work reserved for issue #33 remains separate.

`npm run review:maps` opens `http://127.0.0.1:5180` using synthetic search/detail
fixtures and a local map style, without `.env`, provider keys, PostgreSQL or live
Goong requests. Run `npm run test:maps` and `npm run test:maps:browser` for its
automated checks. The browser command starts its own fixture server. This harness
checks UI behavior and cannot establish live provider or persisted scheduling
success. Full application browser checks still require isolated databases.

## Issue #35 — US007 local acceptance evidence

Branch: `feat/35-itinerary-order-preview`.
Date: `2026-12-24`.
Source build SHA-256: `5bb944290f6024c91529727e7b19ce60a3b892e48cb082fd1449433fd6e80ee9`.
Environment: Local review verification on Linux (mocked `OrderingSuggestionProvider` / mocked `fetch` for OpenAI unit boundary; no local PostgreSQL listening on `127.0.0.1:55432` during this follow-up pass, so DB-backed Jest cases in `activity-ordering.spec.ts` await re-run against PostgreSQL/CI). Prior PR #76 CI run `50426959323` on `2c9b773` passed `20/20` API suites (`230/230` tests, `0` skipped) on PostgreSQL 16. Live `api.openai.com` calls remain unverified under OP13.

| Check | Actual outcome |
|---|---|
| `python3 tools/validate_docs.py` | Exit0: 155 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 contracts passed. |
| `python3 tools/test_validate_docs.py` | Exit0: 4/4 validator regression tests passed. |
| `npm run format:check` | Exit0: all matched files conform to Prettier. |
| `npm run lint` | Exit0: 0 errors, 2 pre-existing warnings (`VietnamMap.tsx`, `maps-review/main.tsx`). |
| `npm run typecheck` | Exit0 across `@vivu/api` and `@vivu/web`. |
| `npm test -w @vivu/web` (`happy-dom`) | Exit0: 10/10 files passed, 56/56 tests passed (`ItineraryOrdering.spec.tsx` 5/5). |
| `npm test -w @vivu/api -- test/activity-ordering.spec.ts` | Exit0 (no `TEST_DATABASE_URL` locally): 1 passed (`OpenAiOrderingSuggestionProvider` unit boundary), 7 DB-backed tests skipped locally (re-run on PostgreSQL/CI required for new assertions). |
| `npm run build` | Exit0: `@vivu/api` and `@vivu/web` built cleanly. |

## US007 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US007-AC01 | Pass (API DB suite verified on CI `2c9b773`; extended prompt-only/boundary/zero-mutation assertions added in `5bb94429...` awaiting PostgreSQL/CI re-run; UI `ItineraryOrdering.spec.tsx` Pass on `5bb94429...`). Rejects empty, single, duplicate, unknown, prompt-only, over-limit, and extra-property requests with `400` without calling the provider or mutating DB rows. |
| US007-AC02 | Pass (`activity-ordering.spec.ts` on CI `2c9b773` + `ItineraryOrdering.spec.tsx` on `5bb94429...`). Valid selected IDs return a read-only `OrderingPreview` with exact IDs, `baseVersion`, rationale, warnings, and optional `routeHints` with unchanged `itineraryVersion`. |
| US007-AC03 | Pass (`activity-ordering.spec.ts` on CI `2c9b773` + `ItineraryOrdering.spec.tsx` UI alert check on `5bb94429...`). Unknown, omitted, duplicate, blank-rationale, and unexpected-property outputs return `400 INVALID_ORDERING_OUTPUT` without modifying the day. |
| US007-AC04 | Pass (`activity-ordering.spec.ts` on CI `2c9b773` + `ItineraryOrdering.spec.tsx` on `5bb94429...`). Preview dismissal triggers zero `PATCH` writes, and `503 ORDERING_ASSISTANCE_UNAVAILABLE` leaves manual **Move up / Move down** and `PATCH /activity-order` functional. |
| US007-AC05 | Pass (`activity-ordering.spec.ts` on CI `2c9b773` + `ItineraryOrdering.spec.tsx` DOM-order check on `5bb94429...`; duplicate-position fallback & selected-version assertions added in `5bb94429...` awaiting PostgreSQL/CI re-run). Editor/Owner confirmation atomically reorders selected slots, increments `itineraryVersion` and selected `Activity.version`, and preserves unselected positions/versions/dates/times. |
| US007-AC06 | Pass (`activity-ordering.spec.ts` on CI `2c9b773` + `ItineraryOrdering.spec.tsx` on `5bb94429...`; same-trip cross-day ID & zero-mutation assertions added in `5bb94429...` awaiting PostgreSQL/CI re-run). Enforces Viewer (`403`), outsider (`404`), foreign day (`404`), cross-day ID (`400`), mismatched permutation (`400`), stale version (`409 STALE_ITINERARY`), untrusted CSRF `Origin` (`403`), concurrent same-version `PATCH` (`[200, 409]`), and per-account/per-IP rate limits (`429`). |
| US007-AC07 | Pass (`activity-ordering.spec.ts` on CI `2c9b773` + `ItineraryOrdering.spec.tsx` on `5bb94429...`). Manual ordering via `PATCH /activity-order` succeeds when `ORDERING_SUGGESTION_PROVIDER` is omitted (`OPENAI_API_KEY` / model unset). |


## Issue #88 regression (30 December 2026)

- Initial PR #94 commit `be3c6b7` (CI run `52771098805`, Ubuntu / PostgreSQL 16.16, LF Source build SHA-256 `247034abfac7709ba571a031b6e49c54a8705cfc4b747d4b43e16e99e0f91335`): Exit0 across `validate_docs.py` (177 scenarios), `format:check`, `lint`, `typecheck`, `build`, `db:check`, `db:migrate` (×2), `356/356` API Jest tests, `121/121` web Vitest tests, and `41 passed / 2 pre-existing fixme skipped` Playwright browser tests (including all 9 `activities.spec.ts` tests).
- Follow-up layout, mobile scroll refinement & `origin/main` (`3e38769`) sync (Linux, Docker PostgreSQL 16-alpine, LF Source build SHA-256: `f5a6f8da2e3dd70a8b322943a46a443f0fbc1785b6eac1bbc3823bd4446c8ca1`): Exit0 across `validate_docs.py` (178 scenarios), `format:check`, `lint`, `typecheck`, web Vitest suite (including DOM container verification in `ItineraryMap.spec.tsx`), and Chromium Playwright suites `activities.spec.ts` (9/9) and `create-trip.spec.ts` (12/12), verifying 1366 × 720 sticky day selector + above-the-fold first stop + scrolling distances/ordering/stops + single-row footer and 390 × 844 multi-stop mobile rendering without a 360px inner scroll clip.

| Scenario | Outcome | Evidence |
|---|---|---|
| US005-AC09 | Pass | Chromium `tests/browser/activities.spec.ts` (`9/9`) and `create-trip.spec.ts` (`12/12`) passed locally post-merge on build `f5a6f8da...` (and `expenses.spec.ts` `2/2` on pre-merge build `10baaa3b...`, CI run `52771098805` on `be3c6b7`), plus web Vitest tests verifying 1366 × 720 sticky day selector, above-the-fold first stop, scrolling road distances/ordering/activities, stationary tabs & single-row action footer, empty-day switching, and 390 × 844 multi-stop mobile rendering without a 360px inner scroll clip. |
