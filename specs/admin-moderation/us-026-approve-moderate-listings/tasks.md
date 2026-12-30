# Tasks for US026 Approve and moderate service listings

Local API/UI implementation and unit/Vitest verification updated on `feat/60-admin-provider-approval` after merging `origin/main` (combining `AdminApprovalController` decision endpoints with `ModerationModule` listing queue & hide/restore moderation in `#admin` `AdminWorkspace`). See [acceptance evidence](../acceptance-evidence.md).
T005/T006 remain open until CI PostgreSQL integration execution and Sprint 3 integrated review complete.

- [x] T001 [US026] Record affected policy/field choices and map every US026-AC scenario to its fixture and API operation.
- [x] T002 [US026] Add incremental persistence constraints and migrations for this story, preserving existing data.
- [x] T003 [US026] Implement session/role/ownership guards and versioned transactional state changes with audit and eligibility updates.
- [x] T004 [US026] Build the UI with validation, pending/rejected status and stale-version recovery.
- [ ] T005 [US026] Verify US026-AC01 through US026-AC06, including unauthorized calls, concurrency and rollback, against an identified build (unit/UI passed locally; CI PostgreSQL integration run pending after `origin/main` merge).
- [ ] T006 [US026] Record actual acceptance outcomes and demonstrate the integrated flow at Sprint 3 review.

Acceptance evidence: [local results](../acceptance-evidence.md). See [spec.md](spec.md) and [plan.md](plan.md).
