# Tasks for US004 Update or delete my Trip safely

All tasks are planned and unchecked. Task IDs are preserved from the earlier
bundle; their scope is this story folder. The story tag now uses US004.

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

### Local regression results (30 December 2026)

Windows, Node 22.22.3, local PostgreSQL 18.6. Source build SHA-256: `38223d836cfde4a5ae16261194148d9d0839efa1b788d9df8ab0667492117072`.

| Scenario | Outcome | Evidence |
|---|---|---|
| US004-AC08 | Pass | Chromium create-trip.spec.ts passed both normal editing and a budget change followed by a concurrent destination edit. The draft title survived and only an explicit save committed it. Trips.spec.tsx and Navigation.spec.tsx passed 18 tests. |
