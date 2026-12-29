# US028 route verification

Local verification on 29 December 2026 for [issue #81](https://github.com/ViVu-Group12/ViVu/issues/81)
on `feat/81-goong-itinerary-routes` after merging `origin/main` (`c4e2dc8`, PR #75)
into `852a909`, renumbering `0010_activity_coordinates` to
`0011_activity_coordinates` (following `0010_provider_role`), aligning the OpenAPI
contract and docs, and adding automated HTTP `401`/`429` route guard tests.

Linux (LF checkout), Node 26.13.0 and Playwright Chromium. PostgreSQL-backed
integration suites (`TEST_DATABASE_URL`) were not re-executed locally in this
worktree; prior full PostgreSQL runs passed on `852a909` in CI run `52478652062`
(0 skipped tests) and on Windows / PostgreSQL 18.6 prior to the `c4e2dc8` merge.
Re-run PostgreSQL CI (`db:migrate` replay, `verify-ci-tests.cjs`, `test:e2e`)
after pushing the `0011_activity_coordinates` merge commit.

Source build SHA-256: `a8e6225f623f1ebe24798d4913df3b59da78791bc309f2cc7a1f1afa4f77ae4c`

`python3 tools/identify_build.py` hashes file bytes, so checkout line endings affect the result.

## Commands

| Check | Observed outcome |
|---|---|
| `python3 tools/validate_docs.py`, `python3 tools/test_validate_docs.py` | Exit0. 165 Markdown files, 24 active stories, 176 scenarios and 10 contracts validated; 4/4 validator tests passed. |
| `npm run format:check` | Exit0. All matched files match Prettier formatting. |
| `npm run lint`, `npm run typecheck` | Exit0 across both `api` and `web` workspaces. |
| `npm run db:check` | Exit0 (`0011_activity_coordinates` chained after `0010_provider_role`). |
| `npm run build` | Exit0 for both API and web builds (Vite warned about chunks over 500 kB). |
| `npm test -w @vivu/api -- maps.spec.ts` | Exit0. 37/37 tests passed (including HTTP `401` unauthenticated and `429` `Retry-After` / `mapRoute` guard checks). |
| `npm test -w @vivu/web` | Exit0. 121/121 tests passed across 19 files (including `ItineraryMap.spec.tsx`, `ItineraryRoutes.spec.ts`, `VietnamMap.spec.tsx`). |
| `npm run test:maps` | Exit0. Typecheck and 11/11 `VietnamMap.spec.tsx` tests passed. |
| `npm run test:maps:browser` | Exit0. 5/5 Playwright Chromium tests passed (`maps.spec.ts` and `routes.spec.ts` at 1366 px and 390 px). |
| `npm run db:migrate`, `activities.spec.ts`, `npm run test:e2e` | Pending CI re-run on `0011_activity_coordinates` (no local `TEST_DATABASE_URL`; previously passed on `852a909` in CI run `52478652062` with 0 skips). |
| `git diff --check` | Pass. |

## Scenario results

| Scenario | Result |
|---|---|
| US028-AC01 | Pass. `ItineraryMap.spec.tsx` checks map and Explore drafts and explicit writes. PostgreSQL reload, title-edit preservation and legacy-row migration upgrade verified in `activities.spec.ts` (CI run `52478652062`; re-verify on `0011` in CI). |
| US028-AC02 | Pass. `ItineraryRoutes.spec.ts` retained schedule numbers 1, 3 and 4 around a manual entry. Playwright switched days and search on the same canvas at 1366 and 390 px. Live geometry was inspected in the earlier smoke test described below. |
| US028-AC03 | Pass. Two eligible days produced exactly two calls. 1,004 m plus 603 m displayed as 1.61 km. No overnight request occurred. |
| US028-AC04 | Pass. Car → Bicycle → Car made two requests. Increasing the day version forced fresh requests for both vehicles. A delayed Car response could not replace Bicycle. Reversing the saved order requested the new first stop at the new version. Removing a stop cleared the line. |
| US028-AC05 | Pass. Empty, single and identical points produced no outbound calls. Two identical stops displayed 0 m. |
| US028-AC06 | Pass. Fixtures covered malformed geometry, invalid distance, no results, transport failure, missing credentials and quota. The unaffected day remained visible and retry recovered the total with one additional call. |
| US028-AC07 | Pass. `maps.spec.ts` verifies unauthenticated `401` and `mapRoute`/`mapRouteIp` `429` with `Retry-After` before DB/provider calls, plus `Cache-Control: private, no-store`. `activities.spec.ts` exercises Viewer reads, rejected Viewer writes, inactive and unrelated members, foreign days, invalid requests and stale versions without provider calls (CI run `52478652062`; re-verify on `0011` in CI). |

The browser regression tests use local tiles and synthetic route responses.

## Earlier live smoke test

The pre-merge run at `a40668d` used a temporary account and public coordinates
near Dai Co Viet and Ton That Tung. Two Activity POSTs returned 201 and an
anonymous leg request returned 401. Car and Bicycle each returned 200 with
2,325 m and 78 points. Chromium showed two pins, a blue line and 2.33 km.
This live check was not repeated after the merge. Production quota remains unverified.
