# Tasks for US004 Update or delete my Trip safely

Story tasks `T012`–`T014` remain unchecked while formal acceptance evidence for
`US004-AC01`–`US004-AC07` is still pending (only `US004-AC08` under Issue #90 is
recorded below). Task IDs are preserved from the earlier bundle; their scope is
this story folder. The story tag now uses US004.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [ ] T012 [US004] Implement server behavior and resource authorization for FR03, FR06.
- [ ] T013 [US004] Implement UI loading, empty, success and error paths for update or delete my trip safely.
- [ ] T014 [US004] Verify all US004-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US004-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

## Issue #90 (US004-AC08)

Cover stale list data, budget changes, concurrent edits, failed refresh, stored drafts and conflicting date changes in Trips.spec.tsx, trips.service.spec.ts and create-trip.spec.ts.

### Verification results (30 December 2026)

- **CI run `52771118787` (`65928e1`, PostgreSQL 16.16, Node 24):** Source build SHA-256 `c731d3a4e3b8cb78a459e9e497f8cb31180523fc1c28e3629f0d98d0a2509c29` (`python tools/identify_build.py` on committed LF tree). Passed `validate_docs.py` (177 active scenarios), `format:check`, `lint`, `typecheck`, `build`, `db:check`, `db:migrate` replay, `356/356` API Jest tests (`0` skipped), `124/124` web Vitest tests (`0` skipped; `Trips.spec.tsx` 10 + `Navigation.spec.tsx` 8), and `41` Playwright Chromium E2E tests (`2` pre-existing `test.fixme` discovery placeholders skipped). Author also ran local verification on Windows, Node 22.22.3, PostgreSQL 18.6.
- **Post-review hardening & `origin/main` (`7e2fab5`) sync (Linux local):** Source build SHA-256 `9d467322d3fe29d2422dafb3ef67afaeba3f6dbb0d6f4e1667e9aa653f9a6b17`. Added stale-fieldset lock and alert preservation, dedicated `loadingEdit` state (no My Trips skeleton flash), refreshed-trip card sync in `edit()`, `back()` in-flight guard, `editStatus` exit resets, numeric `version` guard in `draft.ts`, explicit zero-mutation assertion in `trips.service.spec.ts` (11/11 Pass), expanded `Trips.spec.tsx` (13/13 Pass), updated `Navigation.spec.tsx` for async `GET /trips/:tripId` pre-edit refresh, and two-stage post-budget + concurrent conflict E2E flow in `create-trip.spec.ts`. Local `npm run verify` passed: `validate_docs.py` (`180` active scenarios), `lint`, `typecheck`, web Vitest (`20/20` files, `135/135` tests), and API Jest (`21` passed / `13` DB-backed suites skipped without `TEST_DATABASE_URL`, `185` passed / `171` skipped, including `trips.service.spec.ts` `11/11`), plus `format:check` and `test_validate_docs.py` (`4/4`). DB-backed API suites and hardened Playwright E2E await PostgreSQL/CI re-run.

| Scenario | Outcome | Evidence |
|---|---|---|
| US004-AC08 | Pass (CI `65928e1`; post-merge hardened E2E pending PostgreSQL/CI re-run) | CI run `52771118787` (`c731d3a4...`) passed Chromium `create-trip.spec.ts` (`41 passed`), `Trips.spec.tsx`, and `trips.service.spec.ts`. Post-merge build `9d467322...` passed `npm run verify` (`135/135` web Vitest including `Trips.spec.tsx` 13/13 and `Navigation.spec.tsx`, `185` non-DB API tests including `trips.service.spec.ts` 11/11); DB-backed API suites and hardened `create-trip.spec.ts` awaiting PostgreSQL/CI re-run. |
