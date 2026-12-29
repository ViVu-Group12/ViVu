# Tasks for US023 Manage owned service listings

Local API and UI verification passed for issue #59 on `feat/59-provider-service-listings`.
See [acceptance evidence](../acceptance-evidence.md) and `docs/issue-59-acceptance-evidence.md`.
T006 remains open until Sprint 3 integrated review with US025–US026 (PR #75); US022 (PR #73) and US027 (PR #68) are already merged on `main`.

- [x] T001 [US023] Record affected policy/field choices and map every US023-AC scenario to its fixture and API operation.
- [x] T002 [US023] Add incremental persistence constraints and migrations for this story, preserving existing data.
- [x] T003 [US023] Implement session/role/ownership guards and versioned transactional state changes with audit and eligibility updates.
- [x] T004 [US023] Build the UI with validation, pending/rejected status and stale-version recovery.
- [x] T005 [US023] Verify US023-AC01 through US023-AC06, including unauthorized calls, concurrency and rollback, against an identified build.
- [ ] T006 [US023] Record actual acceptance outcomes and demonstrate the integrated flow at Sprint 3 review.
- [x] T007 [US023] Implement and verify US023-AC07 through US023-AC09, covering confirmed match, rejection, no match, lookup failure and changed-address decisions.

Acceptance evidence: [local results](../acceptance-evidence.md).
