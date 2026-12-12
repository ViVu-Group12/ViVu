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
