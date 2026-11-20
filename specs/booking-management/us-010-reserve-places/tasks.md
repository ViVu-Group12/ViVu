> WITHDRAWN: Removed Provider/internal booking scope; historical only, do not implement.
> Authority: [scope amendment](../../../docs/business/scope-update.md).

# Tasks for US010 Reserve places reliably

All tasks are planned and unchecked. Task IDs are preserved from the earlier
bundle; their scope is this story folder. The story tag now uses US010.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [ ] T009 [US010] Implement server behavior and resource authorization for FR10–FR12, FR15.
- [ ] T010 [US010] Implement UI loading, empty, success and error paths for reserve places reliably.
- [ ] T011 [US010] Verify all US010-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US010-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.
