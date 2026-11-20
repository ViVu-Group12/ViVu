> WITHDRAWN: Removed Provider/internal booking scope; historical only, do not implement.
> Authority: [scope amendment](../../../docs/business/scope-update.md).

# Tasks for US012 Complete fulfilled bookings

All tasks are planned and unchecked. Task IDs are preserved from the earlier
bundle; their scope is this story folder. The story tag now uses US012.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [ ] T015 [US012] Implement server behavior and resource authorization for FR13–FR14.
- [ ] T016 [US012] Implement UI loading, empty, success and error paths for complete fulfilled bookings.
- [ ] T017 [US012] Verify all US012-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US012-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.
