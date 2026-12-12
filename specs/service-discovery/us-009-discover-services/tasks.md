# Tasks for US009 Source-backed Manual Discovery

All tasks are planned and unchecked. Task IDs are preserved from the earlier
bundle; their scope is this story folder. The story tag now uses US009.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [ ] T006 [US009] Implement server behavior and resource authorization for FR09.
- [ ] T007 [US009] Implement source-backed manual search/detail UI with provenance, explicit unknown values and empty/error states.
- [ ] T008 [US009] Verify all US009-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US009-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

- [ ] T009 [US009] Implement and verify US009-AC04 through US009-AC06 with Admin approval/moderation fixtures, current eligibility/version checks and recorded actual outcomes.
- [ ] T010 [US009] Implement and verify confirmed Goong-place links, approved field precedence and fallback under US009-AC07 and US009-AC08.
