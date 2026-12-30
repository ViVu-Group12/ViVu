# Tasks for US005 Manage daily activities

Local implementation and final review acceptance passed for issue #9 and issue #88 (`US005-AC09`).
Completed verification tasks below refer to recorded local and CI evidence. See
[acceptance evidence](../acceptance-evidence.md) and [implementation notes](../implementation.md).
PostgreSQL 16.16 local acceptance and CI passed (`c80dd9c`, `be3c6b7`); follow-up mobile scroll fix verified locally.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [x] T015 [US005] Implement server behavior and resource authorization for FR04.
- [x] T016 [US005] Implement UI loading, empty, success and error paths for manage daily activities.
- [x] T017 [US005] Verify all US005-AC scenarios and record build, actual result and evidence.
- [x] T018 [US005] Issue #88 (`US005-AC09`): scroll road distances, ordering controls, and activities together with a sticky desktop day selector, compact single-row footer, and non-clipping mobile layout.

## Verification and Handover

Run every US005-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

Acceptance evidence: [local results](../acceptance-evidence.md).

## Issue #88 (US005-AC09)

Exercise a short desktop viewport in activities.spec.ts with multiple stops, fixed tabs and actions, then switch to an empty day and check the narrow phone layout.
