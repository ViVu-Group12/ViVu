# Tasks for US002

Status: Local implementation and fixture acceptance complete; live providers Pending. Follow [plan](plan.md) and [approved design](../rebuild-design.md).
US001 T003 owns shared setup; US002 consumes it.

- [x] T006 [US002] Session/profile/Trip-guard integration. Trace: US002-AC01-AC08.
- [x] T007 [US002] Login/restore/logout and Trip continuity UI. Trace: US002-AC01-AC08.
- [x] T008 [US002] Fresh acceptance and evidence. Trace: US002-AC01-AC10.
- [x] T093 [US002] Browser-bound Google authorization. Trace: US002-AC09.
- [x] T094 [US002] Claims, stable identity and collision safety. Trace: US002-AC09-AC10.
- [x] T095 [US002] Google/session browser/security regression checks. Trace: US002-AC01-AC10.
- [x] T096 [US002] Profile shared language, fixed VND and unsupported-control cleanup (Issue #93). Trace: US002-AC11.

Run real-PostgreSQL, existing Trip and browser suites; record source hash, actual
commands/results and each criterion before marking tasks complete.

Acceptance evidence: [fresh acceptance evidence](../acceptance-evidence.md). Live Gmail/Google and remote CI remain explicitly Pending/Not Run.

## Issue #93 (US002-AC11)

Verify English and Vietnamese selection, browser persistence/reload, invalid and unavailable storage, shared PlannerHeader/Profile/provider-panel sync, fixed VND display, zero account writes, and removal of unsupported controls in `Profile.spec.tsx` and `create-trip.spec.ts`. Retain provider and account coverage.
