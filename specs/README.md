# ViVu Feature Specifications

This is a specification-driven document structure. CLI commands and assistant
integrations have not been installed.

| Feature | Delivery | Stories | Scope |
|---|---|---|---|
| [Accounts and Trip Planning](001-accounts-trips/spec.md) | Sprint 1, Weeks 10–11 | 6 | FR01–FR06; WBS 1.6–1.8 |
| [Provider Catalog and Capacity-safe Booking](002-catalog-booking/spec.md) | Sprint 2, Weeks 12–13 | 5 | FR07–FR15; WBS 2.3–2.6 |
| [Trip Collaboration and Shared Expenses](003-collaboration-expenses/spec.md) | Sprint 3, Weeks 14–15 | 4 | FR16–FR22; WBS 3.1–3.3 |
| [Verified Service Reviews](004-verified-reviews/spec.md) | Sprint 3, Weeks 14–15 | 2 | FR23–FR24; WBS 3.4 |

Each feature contains `spec.md`, `plan.md`, `tasks.md`, `research.md`,
`data-model.md`, `quickstart.md`, `contracts/openapi.json` and
`checklists/requirements.md`.

Stories are local to their feature. Use `001-accounts-trips/US01` when referring to
one from another feature. Every story includes priority, an As a / I want / so that
statement, independent verification and numbered Given/When/Then scenarios.
Tasks use `[US01]` tags to make the connection explicit.

Read the [constitution](../.specify/memory/constitution.md),
[project documentation](../docs/README.md), [business rules](../docs/business/business-rules.md)
and [open decisions](../docs/business/open-points.md) before implementation.
Global documentation owns product-wide rules; feature files own their story/task
traceability. Keep both in sync when an approved decision changes behavior.

All implementation tasks remain unchecked; contracts and technical policies are
proposed. Basic Provider/Admin dashboards (FR25, WBS 3.5) remain optional backlog
scope and are intentionally not a mandatory feature specification.
