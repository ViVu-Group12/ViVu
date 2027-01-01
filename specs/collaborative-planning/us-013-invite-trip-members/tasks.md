# Tasks for US013 Invite Travelers to my Trip

Local PostgreSQL 16 API and Vitest UI verification passed for issues #53 and #62 on
`feat/53-trip-invitations`. See [acceptance evidence](../acceptance-evidence.md) and
`docs/issue-53-acceptance-evidence.md`.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [x] T003 [US013] Implement server behavior and resource authorization for FR16–FR17.
- [x] T004 [US013] Implement UI loading, empty, success and error paths for invite travelers to my trip.
- [x] T005 [US013] Verify all US013-AC scenarios and record build, actual result and evidence.
- [x] T006 [US013] Replace inactive Trip form invite placeholders with guidance for the standalone Group & Expenses page and verify US013-AC05 create/edit paths (Issues #87 and #97).

## Verification and Handover

Run every US013-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

Acceptance evidence: [local results](../acceptance-evidence.md).

## Issues #87 and #97 (US013-AC05)

Verify the pre-save create/edit guidance, post-create notice, absence of inactive invite controls, zero `/invitations` requests, and unchanged draft in `Navigation.spec.tsx`. In `create-trip.spec.ts`, verify that both `Manage Group` on a saved Trip card and `Manage Group & Expenses` on the edit form open `#group/<tripId>` with `Create Code` visible. Check code creation in `Collaboration.spec.tsx`.
