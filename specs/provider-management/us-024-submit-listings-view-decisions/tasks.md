# Tasks for US024 Submit listings and view decisions

Local API and UI verification passed for service listings in issue #59 on `feat/59-provider-service-listings`.
See [acceptance evidence](../acceptance-evidence.md) and `docs/issue-59-acceptance-evidence.md`.
T006 remains open until Sprint 3 integrated review with US025–US026 (PR #75); US022 (PR #73) and US027 (PR #68) are already merged on `main`.

- [x] T001 [US024] Record affected policy/field choices and map every US024-AC scenario to its fixture and API operation.
- [x] T002 [US024] Add incremental persistence constraints and migrations for this story, preserving existing data.
- [x] T003 [US024] Implement session/role/ownership guards and versioned transactional state changes with audit and eligibility updates.
- [x] T004 [US024] Build the UI with validation, pending/rejected status and stale-version recovery.
- [x] T005 [US024] Verify US024-AC01 through US024-AC06, including unauthorized calls, concurrency and rollback, against an identified build.
- [ ] T006 [US024] Record actual acceptance outcomes and demonstrate the integrated flow at Sprint 3 review.

Acceptance evidence: [local results](../acceptance-evidence.md).
