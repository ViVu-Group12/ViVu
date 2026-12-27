# Tasks for US006 Understand and confirm overlapping activities

Local implementation and final review acceptance passed for issue #9.
Completed verification tasks below refer to the final local evidence. See
[acceptance evidence](../acceptance-evidence.md) and [implementation notes](../implementation.md).
PostgreSQL 16.16 local acceptance passed. Remote CI is not yet verified.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [x] T018 [US006] Implement server behavior and resource authorization for FR05.
- [x] T019 [US006] Implement UI loading, empty, success and error paths for understand and confirm overlapping activities.
- [x] T020 [US006] Verify all US006-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US006-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

Acceptance evidence: [local results](../acceptance-evidence.md).
