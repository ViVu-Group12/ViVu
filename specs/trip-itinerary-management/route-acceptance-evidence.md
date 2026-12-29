# US028 route verification

Local run on 29 December 2026 for [issue #81](https://github.com/ViVu-Group12/ViVu/issues/81).
The tested working tree includes the route fixes on top of `580bb47` on
`feat/81-goong-itinerary-routes`. That merge combined PR #82 head `8dc34cd`
with main `9f00029`. Migration `0010_activity_coordinates` follows
`0009_provider_service_listings`.

Windows, Node 24.22.1, PostgreSQL 18.6 in a disposable loopback cluster,
preview mail and Playwright Chromium. These are local results.

Source build SHA-256: `aef86d7595313539083aeaa0b89c5b565f82ded27f76707174b2aacbfd9e766c`

`python tools/identify_build.py` hashes file bytes, so checkout line endings affect the result.

## Commands

| Check | Observed outcome |
|---|---|
| `python tools/validate_docs.py`, `python tools/test_validate_docs.py` | 176 scenarios validated and 4 validator tests passed. |
| `npm run format:check` | 240 files flagged in the Windows checkout. Passed on an LF copy including the route fixes. |
| `npm run db:check`, `npm run db:migrate` twice, `npm run db:seed` | Passed on a fresh database, including migration replay. |
| `npm run verify` | Exit0. Documentation, lint and both typechecks passed. 345/345 API tests and 112/112 web tests passed with no skips. |
| `npm run build` | API and web builds passed. Vite warned about chunks over 500 kB. |
| `npm run test:maps` | 11/11 map tests passed. |
| `npm run test:maps:browser` | 5/5 browser tests passed. |
| `npm run test:e2e` | 40 passed. Playwright skipped two existing Discovery cases marked `test.fixme` in `discovery-requirements.spec.ts`. |
| `git diff --check`, `git diff --cached --check` | Passed. |

## Scenario results

| Scenario | Result |
|---|---|
| US028-AC01 | Pass. ItineraryMap checks map and Explore drafts and explicit writes. PostgreSQL reload and a title edit preserved the coordinates. The migration upgrade test retained a legacy row with null coordinates. |
| US028-AC02 | Pass. ItineraryRoutes retained schedule numbers 1, 3 and 4 around a manual entry. Playwright switched days and search on the same canvas at 1366 and 390 px. Live geometry was inspected in the earlier smoke test described below. |
| US028-AC03 | Pass. Two eligible days produced exactly two calls. 1,004 m plus 603 m displayed as 1.61 km. No overnight request occurred. |
| US028-AC04 | Pass. Car → Bicycle → Car made two requests. Increasing the day version forced fresh requests for both vehicles. A delayed Car response could not replace Bicycle. Reversing the saved order requested the new first stop at the new version. Removing a stop cleared the line. |
| US028-AC05 | Pass. Empty, single and identical points produced no outbound calls. Two identical stops displayed 0 m. |
| US028-AC06 | Pass. Fixtures covered malformed geometry, invalid distance, no results, transport failure, missing credentials and quota. The unaffected day remained visible and retry recovered the total with one additional call. |
| US028-AC07 | Pass. HTTP and database tests exercised Viewer reads, rejected Viewer writes, inactive and unrelated members, foreign days, invalid requests and stale versions. Unavailable or stale resources did not trigger a provider call. |

The browser regression tests use local tiles and synthetic route responses.

## Earlier live smoke test

The pre-merge run at `a40668d` used a temporary account and public coordinates
near Dai Co Viet and Ton That Tung. Two Activity POSTs returned 201 and an
anonymous leg request returned 401. Car and Bicycle each returned 200 with
2,325 m and 78 points. Chromium showed two pins, a blue line and 2.33 km.
This live check was not repeated after the merge. Production quota remains unverified.
