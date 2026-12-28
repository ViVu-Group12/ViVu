# US028 route verification

Local run on 29 December 2026 for [issue #81](https://github.com/ViVu-Group12/ViVu/issues/81).
Source commit `a40668d` on `feat/81-goong-itinerary-routes`, based on `1781c39`.
Windows, Node 22.22.3, PostgreSQL 18.6, local preview mail and Playwright Chromium.
A separate loopback PostgreSQL cluster was used because the configured development
endpoint was offline. No deployment or CI result is claimed.

Source build SHA-256: `3e539ae45f7da61bccb6982d98ca1807c796ac9cfe87c1241c43e807cbf13b17`

The digest covers 286 tracked files under `apps/` and `tools/maps-review/` plus
the root package manifest and lockfile, in sorted path order. Each record contains
the UTF-8 repository path, NUL, file bytes with CRLF normalized to LF, and NUL.

## Commands

| Check | Observed outcome |
|---|---|
| `npm run db:migrate` twice, `npm run db:check`, `npm run db:seed` | Exit0. Fresh migration and replay succeeded. The seed creates no account credentials. |
| `npm run verify` | Exit0 twice during development. Final code passed lint, both typechecks, 334/334 API tests in 31 suites and 106/106 web tests in 17 files. |
| `npm run build` | Exit0. API and web builds succeeded. Vite reported the large bundle warning. |
| `npm run test:maps` | Exit0. Typecheck and 11/11 map tests passed. |
| `npm run test:maps:browser` | Exit0 on two consecutive runs, 5/5 each. An initial run found an obsolete Cafes selector in the review harness. The disabled category assertion now targets Restaurant. |
| Local browser smoke test with live Goong | Two authenticated Activity POSTs returned 201. An anonymous leg request returned 401. Car and Bicycle each returned 200, 2,325 m and 78 decoded points on the same Hanoi sample. The rendered map showed two pins, a blue road line and 2.33 km. |

## Scenario results

| Scenario | Result |
|---|---|
| US028-AC01 | Pass. ItineraryMap checks map and Explore drafts and explicit writes. PostgreSQL reload and a title edit preserved the coordinates. The migration upgrade test retained a legacy row with null coordinates. |
| US028-AC02 | Pass. ItineraryRoutes retained schedule numbers 1, 3 and 4 around a manual entry. Playwright switched days and search on the same canvas at 1366 and 390 px. The live road geometry was inspected in Chromium. |
| US028-AC03 | Pass. Two eligible days produced exactly two calls. 1,004 m plus 603 m displayed as 1.61 km. No overnight request occurred. |
| US028-AC04 | Pass. A delayed Car response could not replace Bicycle. Reversing the saved order requested the new first stop at the new version. Removing a stop cleared the line. |
| US028-AC05 | Pass. Empty, single and identical points produced no outbound calls. Two identical stops displayed 0 m. |
| US028-AC06 | Pass. Fixtures covered malformed geometry, invalid distance, no results, transport failure, missing credentials and quota. The unaffected day remained visible and retry recovered the total with one additional call. |
| US028-AC07 | Pass. HTTP and database tests exercised Viewer reads, rejected Viewer writes, inactive and unrelated members, foreign days, invalid requests and stale versions. Unavailable or stale resources did not trigger a provider call. |

The browser regression tests use local tiles and synthetic route responses.
The separate live smoke test used a temporary test account and public coordinates
near Dai Co Viet and Ton That Tung. Matching distances for these two profiles are
specific to that sample. Production quota and the migration order after pending
Provider and Admin PRs remain integration checks.
