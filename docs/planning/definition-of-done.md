> HISTORICAL DELIVERY BASELINE: original weeks/WBS/SP are retained for traceability, not current feature commitments. Use [scope amendment](../business/scope-update.md) and [active inventory](../../specs/inventory.json). Re-estimate removed/replacement work before acceptance.

# Definition of Done and Sprint Calendar
## Scrum roles
PO orders the backlog and accepts product value; Scrum Master coordinates impediments and events; BA maintains rules and testable requirements; Tech Lead coordinates architecture; UX, developers, QA and DevOps jointly produce the increment. Individual assignments are pending.
## Definition of Done
- Code has been reviewed and the relevant build and tests pass.
- Data persists and server-side validation and resource authorization are enforced.
- UI loading, empty, success and error states exist for the delivered flow.
- Schema, migrations, API contract and tests match the implementation.
- The increment is demonstrated and defects are recorded with evidence.
- Release has no unresolved Critical/High defect and can start from a fresh clone.
## Sprint events
Hold planning at sprint start, short daily coordination, refinement as needed, and review/retrospective at sprint end. Meeting times are to be agreed by the team.
## Sprint calendar
| Period | Increment | Exit evidence |
|---|---|---|
| W9 | Preparation | Scope, personas, roles and backlog |
| W10–11 | Foundation and Trip Planner | Auth → Trip → Activity demo and persistence tests |
| W12–13 | Catalog and Booking | Publish → Search → Book; concurrency tests |
| W14–15 | Group Travel and Release Candidate | Roles, expenses, reviews, staging and regression |
| W16 | Final Acceptance | UAT, demonstration and submission |
Do not mark an item done solely because code exists. A test plan is not a passing test report.
