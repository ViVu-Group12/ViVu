# Tasks for US009 Source-backed Manual Discovery

Acceptance evidence: [Local US009 results](../acceptance-evidence.md)

Status: Partial against the approved scope. T006/T007 have local baseline coverage; full approved Provider eligibility/precedence and shared US019 transitions remain pending. T008 remains incomplete. Task IDs are preserved; unchecked items do not mean the recorded baseline checks were not run.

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

## Self-collected restaurant photos (issue #119)

Local image checks passed in the [acceptance evidence](../acceptance-evidence.md). Story checkboxes remain open pending the full US009 acceptance suite.

- [ ] T018 [US009] Recover and compress all 20 restaurant photos and retain source attribution in the cleaned dataset (US009-AC18).
- [ ] T019 [US009] Verify local catalog photo paths, record eligibility and Explore rendering (US009-AC18).

- [ ] T020 [US009] Check the 17 location-backed records, exclude three unresolved locations and verify the seed is idempotent (US009-AC18).
