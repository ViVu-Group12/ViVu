# Issue 9 daily activity acceptance evidence

Date: 25 November 2026 (Asia/Saigon). Branch: `feat/9-daily-activity-scheduling`.
Base commit: `2f08c9a3376d842c3794f7a2ec3841e5b0a755fd`; results were recorded before the implementation commit.
Source build SHA-256: `96bb360d43ad169f055e5aec870436f3adebedb7e90ebbe3297079f988d8a7f4`.
Identified using `python tools/identify_build.py`.
See [implementation notes](implementation.md) for API and Figma sources.

## Environment and actual outcomes

Windows, Node 24, PostgreSQL 18 in an isolated cluster on `127.0.0.1:55434`.
Development, API-test and browser databases are separate from existing account
databases. API tests create/remove disposable databases. Mail uses preview/fixtures;
no real Gmail or Google provider flow was exercised.

| Check | Actual outcome |
|---|---|
| `npm run verify` | Exit0: documentation, lint, both typechecks, 14 API suites / 126 tests, 2 web suites / 3 tests |
| `npm run build` | Exit0 for API and web |
| `npm run format:check` | Exit0 after formatting generated metadata |
| `npm run db:migrate` / `npm run db:seed` | Exit0 on dedicated development database; no credentials seeded |
| `npm run db:generate -w @vivu/api` | Exit0; no remaining schema changes |
| Browser acceptance | 22 passed: 16 existing account cases plus 6 scheduling cases |
| Independent review | Two findings reproduced, fixed and rechecked; no remaining important findings reported |
| `git diff --check` | Exit0 |

The Windows `python3` launcher was unavailable, so an ignored local shim forwarded
to installed Python. Browser acceptance used Edge through an ignored configuration
extending the repository Playwright config. PostgreSQL 16 and remote CI for this
increment remain Not Run. No push, merge or real application-database upgrade occurred.

Private local logs: `.local/scheduling-final-verify.log` and
`.local/scheduling-browser.log`. Inspected screenshots:
`test-results/itinerary-desktop.png` (1440 x 900) and
`test-results/itinerary-mobile.png` (390px wide). Panel/card styling, original Figma
map/vector assets and the mobile form were inspected. The backdrop is illustrative;
no activity coordinates or routing guarantees are invented.

## US005 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US005-AC01 | Pass. Valid authorized activity creation persists on the local TripDay; browser save/reload. Pass. |
| US005-AC02 | Pass. Foreign TripDay receives 404 without mutation. Pass. |
| US005-AC03 | Pass. Viewer writes receive 403; inactive membership receives 404, including after an overlap warning. Browser Viewer UI and direct API-write rejection. Pass. |
| US005-AC04 | Pass. Equal/inverted times, missing offsets and times outside the local day fail without writes. Pass. |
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
| US006-AC04 | Pass. A containing interval produces a warning and no write. Pass. |
| US006-AC05 | Pass. Browser cancellation leaves the original activity and no proposed activity. Pass. |
| US006-AC06 | Pass. A committed day change invalidates the earlier confirmation with `STALE_ITINERARY`. Pass. |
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

Intermediate checks exposed shared auth rate limits between browser fixtures and
horizontal overflow from the map. Fixtures now isolate rate limits, and the layout
clips the backdrop at the viewport. Final runs above supersede those failures.
