# Tasks for US025 Approve or reject Provider profiles

Local API/UI implementation and unit/Vitest verification updated on `feat/60-admin-provider-approval` after merging `origin/main` (including `0010_provider_role.sql`, unified `ModerationPersistence`, and `#admin` `AdminWorkspace` integration). See [acceptance evidence](../acceptance-evidence.md).
T005/T006 remain open until CI PostgreSQL integration execution and Sprint 3 integrated review complete.

- [x] T001 [US025] Record affected policy/field choices and map every US025-AC scenario to its fixture and API operation.
- [x] T002 [US025] Add incremental persistence constraints and migrations for this story, preserving existing data.
- [x] T003 [US025] Implement session/role/ownership guards and versioned transactional state changes with audit and eligibility updates.
- [x] T004 [US025] Build the UI with validation, pending/rejected status and stale-version recovery.
- [ ] T005 [US025] Verify US025-AC01 through US025-AC06, including unauthorized calls, concurrency and rollback, against an identified build (unit/UI passed locally; CI PostgreSQL integration run pending after `origin/main` merge).
- [ ] T006 [US025] Record actual acceptance outcomes and demonstrate the integrated flow at Sprint 3 review.

Acceptance evidence: [local results](../acceptance-evidence.md). See [spec.md](spec.md) and [plan.md](plan.md).
