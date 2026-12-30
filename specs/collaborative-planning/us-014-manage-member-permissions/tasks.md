# Tasks for US014 Enforce member permissions

Local PostgreSQL 16 API and Vitest UI verification passed for issues #53 and #62 on
`feat/53-trip-invitations` (US014-AC05 historical share preservation verified against a
test-only `historical_shares` foreign key pending US015–US016 expense tables). See
[acceptance evidence](../acceptance-evidence.md) and `docs/issue-53-acceptance-evidence.md`.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [x] T006 [US014] Implement server behavior and resource authorization for FR18.
- [x] T007 [US014] Implement UI loading, empty, success and error paths for enforce member permissions.
- [x] T008 [US014] Verify all US014-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US014-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

Acceptance evidence: [local results](../acceptance-evidence.md).
