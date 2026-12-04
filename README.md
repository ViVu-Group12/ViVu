# ViVu Travel Planning and Discovery Platform

SWE 2026-1, Group 12. ViVu supports source-backed discovery of destinations,
regional foods, restaurants and hotels; private manual itineraries; group
permissions; shared expenses; and evidence-linked AI review summaries.

## Current Scope

- Public signup assigns Traveler. Provider profile/service management and Admin approval/content moderation are active Sprint 3 scope under US022-US027.
- Users choose their activities. LLM ordering is a read-only exact-selection preview,
  applied only after explicit authorized confirmation; manual planning remains usable.
- Natural-language discovery exposes editable filters and preserves allergy evidence uncertainty.
- Establishment websites/calls open externally. There is no internal Booking,
  Slot inventory, checkout, payment or replacement booking-tracking workflow.
- Review summaries highlight important positive and negative details independently
  of overall sentiment. Users may choose to submit reviews without evidence or an itinerary Activity; optional receipts/photos remain private; publication and evidence-handling details remain open.

## Documentation and Review

- [Current scope authority](specs/_shared/business/scope-update.md)
- [Feature/story index](specs/README.md) and [status inventory](specs/inventory.json)
- [Shared specification context](specs/_shared/README.md)
- [Issue #37 Sprint review and refined Sprint 3 backlog](docs/planning/sprint-3-backlog.md)
- [Formatted Agile plan](docs/planning/ViVu_12_Agile_Plan.xlsx)
- [Repository working rules](AGENTS.md)
- [Constitution](.specify/memory/constitution.md)

This repository contains the active specifications, the issue #8 Trip CRUD slice
and the rebuilt issue #7 accounts under `apps/`. See the account
[startup guide](specs/user-management/implementation.md) and
[fresh acceptance evidence](specs/user-management/acceptance-evidence.md) for actual local results. The Google Doc is maintained separately. Earlier sprint estimates
are historical and must be re-estimated after the scope change.

## Structure and Checks

```text
specs/_shared/              Required cross-feature rules, design and acceptance context
specs/<feature>/us-xxx-*/    Exactly one story with spec.md, plan.md and tasks.md
.specify/memory/            Constitution
tools/validate_docs.py      Structure, links, status and contract checks
apps/api/                   NestJS API and incremental PostgreSQL migration
apps/web/                   React Trip CRUD interface
```

Run `python tools/validate_docs.py`. Documentation checks are not application tests.
See [IMPLEMENTATION.md](IMPLEMENTATION.md) for local application setup.
Keep existing IDs stable. Follow the branch, commit and merge rules in AGENTS.md.
See [acceptance coverage](specs/_shared/testing/acceptance-criteria.md) for scenario tracing.
Documentation updates do not automatically synchronize the Google Doc.
