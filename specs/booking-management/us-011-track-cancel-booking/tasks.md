> WITHDRAWN: Removed Provider/internal booking scope; historical only, do not implement.
> Authority: [scope amendment](../../../docs/business/scope-update.md).

# Tasks for US011 Track and cancel my Booking

All tasks are planned and unchecked. Task IDs are preserved from the earlier
bundle; their scope is this story folder. The story tag now uses US011.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [ ] T012 [US011] Implement server behavior and resource authorization for FR13–FR15.
- [ ] T013 [US011] Implement UI loading, empty, success and error paths for track and cancel my booking.
- [ ] T014 [US011] Verify all US011-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US011-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.
