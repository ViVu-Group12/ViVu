# Tasks for US015 Record budget and shared expenses

Local API, UI, and browser E2E verification passed for issue #116 on `feat/116-member-expense-permissions`.
See [acceptance evidence](../acceptance-evidence.md).

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

The checks below passed locally for [#116](https://github.com/ViVu-Group12/ViVu/issues/116). The #54 results apply to the original permissions.

- [x] T009 [US015] Implement server behavior and resource authorization for FR19, FR22.
- [x] T010 [US015] Implement UI loading, empty, success and error paths for record budget and shared expenses.
- [x] T011 [US015] Verify all US015-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US015-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

Acceptance evidence: [local results](../acceptance-evidence.md).
