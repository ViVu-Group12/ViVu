# Repository Content Audit

Audit date: 21 November 2026. This is an inventory and review recommendation,
not permission to delete, move, commit or push anything. Only this report and
its JSON inventory are written by this scan. Existing working-tree edits remain untouched.

## Definition of the Current Spec Kit

The [complete JSON inventory](repo-content-audit.json) contains one record per
scanned file, including classification, Git state, size, hash and current Markdown references.

Core: `.specify/memory/constitution.md`, `specs/README.md`, `specs/inventory.json`
and the seven feature folders whose stories are Active. A story lives at
`specs/<feature>/us-xxx-<story>/` and contains spec.md, plan.md and tasks.md,
plus a checklist. Shared feature data-model/research/contracts are also core.

Not every Markdown file is a story spec, and not every non-core file is disposable.
The active specs still depend on central rules/design/scope documentation in docs/.

## Summary

Inspected 407 existing files excluding .git metadata and the two audit outputs: 50 tracked, 149 untracked and 208 ignored local files. Filesystem/cache/export files were included, not just git ls-files.

| Category | Existing files | Suggested disposition |
|---|---|---|
| Active Spec Kit | 91 | Keep |
| Repository support, not story specifications | 5 | Keep |
| Current project documentation outside the Spec Kit tree | 19 | Keep until dependencies are relocated |
| Withdrawn or blocked feature material | 39 | Separate from the active Spec Kit after review |
| Historical SDLC planning and migration records | 7 | Archive or remove from a strict Spec Kit checkout after review |
| Archived old documentation | 18 | Move outside a strict Spec Kit checkout or retain as an explicit archive |
| Legacy diagram PNGs | 18 | Review for archive/removal |
| Generator for the removed design | 1 | Retire or rewrite before reuse |
| Review and comparison working records | 1 | Keep outside core specs or archive after review |
| Ignored local exports and backups | 207 | Keep outside the clean repo view; delete only after explicit review |
| Generated Python cache | 1 | Regenerable cleanup candidate |

## High-priority Findings

1. **Inactive features are still beside active specifications.** `specs/service-catalog-management/` and `specs/booking-management/` are withdrawn; `specs/review-rating/` is blocked pending redesign. They are not current implementation work. Keep evidence elsewhere or separate them explicitly before presenting a Spec Kit-only tree.

2. **Old diagram assets and generator remain in the current tree.** The current diagram Markdown uses Mermaid, while tools/generate_diagrams.py still writes Provider/Booking/Slot/checkout PNGs to docs/diagrams. Running it can recreate stale output. The scan checks inbound links from current Markdown before suggesting removal.

3. **Historical SDLC planning is not current Spec Kit scope.** Old sprint plans, feasibility/stakeholder narratives, migration records and archived baselines are traceability/documentation, not story folders. They still contain former Providers, booking demos and original 146-SP estimates. Historical banners do not make them active requirements.

4. **Local export packages make the workspace look duplicated.** ViVu-Spec-Kit/, ViVu-Documentation/, their ZIPs and task-local builders are ignored exports/backups. They are separate from the active specs/ tree. Local presence does not mean they were pushed.

5. **Core specs depend on non-core project documents.** Do not delete all of docs/ blindly: business/scope-update.md, business rules/open points, architecture and data design are linked by active story files. A strict Spec Kit-only cleanup must first relocate the relevant rules and repair links.

## Proposed Clean View

```text
README.md
AGENT.md
AGENTS.md
.gitignore
.specify/memory/constitution.md
specs/README.md
specs/inventory.json
specs/<active-feature>/README.md
specs/<active-feature>/{data-model.md,research.md,contracts/openapi.json}
specs/<active-feature>/us-xxx-<story>/{spec.md,plan.md,tasks.md,checklists/requirements.md}
tools/validate_docs.py
docs/<required-shared-context>  # keep until rules/design are relocated
```

A stricter view without docs/ is possible only after moving its required shared context, not by deleting referenced source material. Withdrawn/blocked features, archives, old delivery documents, legacy PNGs/generator and local exports are candidates for a separate archive.

## Withdrawn or blocked feature material

Removed Provider/Booking stories and blocked review-authoring/rating design, including historical contracts.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [specs/booking-management/README.md](<../../specs/booking-management/README.md>) | untracked | 0 |
| [specs/booking-management/contracts/historical-openapi.json](<../../specs/booking-management/contracts/historical-openapi.json>) | untracked | 0 |
| [specs/booking-management/contracts/openapi.json](<../../specs/booking-management/contracts/openapi.json>) | untracked | 0 |
| [specs/booking-management/data-model.md](<../../specs/booking-management/data-model.md>) | untracked | 0 |
| [specs/booking-management/research.md](<../../specs/booking-management/research.md>) | untracked | 0 |
| [specs/booking-management/us-010-reserve-places/checklists/requirements.md](<../../specs/booking-management/us-010-reserve-places/checklists/requirements.md>) | untracked | 0 |
| [specs/booking-management/us-010-reserve-places/plan.md](<../../specs/booking-management/us-010-reserve-places/plan.md>) | untracked | 0 |
| [specs/booking-management/us-010-reserve-places/spec.md](<../../specs/booking-management/us-010-reserve-places/spec.md>) | untracked | 1; e.g. [specs/README.md](<../../specs/README.md>) |
| [specs/booking-management/us-010-reserve-places/tasks.md](<../../specs/booking-management/us-010-reserve-places/tasks.md>) | untracked | 0 |
| [specs/booking-management/us-011-track-cancel-booking/checklists/requirements.md](<../../specs/booking-management/us-011-track-cancel-booking/checklists/requirements.md>) | untracked | 0 |
| [specs/booking-management/us-011-track-cancel-booking/plan.md](<../../specs/booking-management/us-011-track-cancel-booking/plan.md>) | untracked | 0 |
| [specs/booking-management/us-011-track-cancel-booking/spec.md](<../../specs/booking-management/us-011-track-cancel-booking/spec.md>) | untracked | 1; e.g. [specs/README.md](<../../specs/README.md>) |
| [specs/booking-management/us-011-track-cancel-booking/tasks.md](<../../specs/booking-management/us-011-track-cancel-booking/tasks.md>) | untracked | 0 |
| [specs/booking-management/us-012-complete-booking/checklists/requirements.md](<../../specs/booking-management/us-012-complete-booking/checklists/requirements.md>) | untracked | 0 |
| [specs/booking-management/us-012-complete-booking/plan.md](<../../specs/booking-management/us-012-complete-booking/plan.md>) | untracked | 0 |
| [specs/booking-management/us-012-complete-booking/spec.md](<../../specs/booking-management/us-012-complete-booking/spec.md>) | untracked | 1; e.g. [specs/README.md](<../../specs/README.md>) |
| [specs/booking-management/us-012-complete-booking/tasks.md](<../../specs/booking-management/us-012-complete-booking/tasks.md>) | untracked | 0 |
| [specs/review-rating/README.md](<../../specs/review-rating/README.md>) | untracked | 0 |
| [specs/review-rating/contracts/historical-openapi.json](<../../specs/review-rating/contracts/historical-openapi.json>) | untracked | 0 |
| [specs/review-rating/contracts/openapi.json](<../../specs/review-rating/contracts/openapi.json>) | untracked | 0 |
| [specs/review-rating/data-model.md](<../../specs/review-rating/data-model.md>) | untracked | 0 |
| [specs/review-rating/research.md](<../../specs/review-rating/research.md>) | untracked | 0 |
| [specs/review-rating/us-017-submit-review-with-evidence/checklists/requirements.md](<../../specs/review-rating/us-017-submit-review-with-evidence/checklists/requirements.md>) | untracked | 0 |
| [specs/review-rating/us-017-submit-review-with-evidence/plan.md](<../../specs/review-rating/us-017-submit-review-with-evidence/plan.md>) | untracked | 0 |
| [specs/review-rating/us-017-submit-review-with-evidence/spec.md](<../../specs/review-rating/us-017-submit-review-with-evidence/spec.md>) | untracked | 1; e.g. [specs/README.md](<../../specs/README.md>) |
| [specs/review-rating/us-017-submit-review-with-evidence/tasks.md](<../../specs/review-rating/us-017-submit-review-with-evidence/tasks.md>) | untracked | 0 |
| [specs/review-rating/us-018-view-place-ratings/checklists/requirements.md](<../../specs/review-rating/us-018-view-place-ratings/checklists/requirements.md>) | untracked | 0 |
| [specs/review-rating/us-018-view-place-ratings/plan.md](<../../specs/review-rating/us-018-view-place-ratings/plan.md>) | untracked | 0 |
| [specs/review-rating/us-018-view-place-ratings/spec.md](<../../specs/review-rating/us-018-view-place-ratings/spec.md>) | untracked | 1; e.g. [specs/README.md](<../../specs/README.md>) |
| [specs/review-rating/us-018-view-place-ratings/tasks.md](<../../specs/review-rating/us-018-view-place-ratings/tasks.md>) | untracked | 0 |
| [specs/service-catalog-management/README.md](<../../specs/service-catalog-management/README.md>) | untracked | 0 |
| [specs/service-catalog-management/contracts/historical-openapi.json](<../../specs/service-catalog-management/contracts/historical-openapi.json>) | untracked | 0 |
| [specs/service-catalog-management/contracts/openapi.json](<../../specs/service-catalog-management/contracts/openapi.json>) | untracked | 0 |
| [specs/service-catalog-management/data-model.md](<../../specs/service-catalog-management/data-model.md>) | untracked | 0 |
| [specs/service-catalog-management/research.md](<../../specs/service-catalog-management/research.md>) | untracked | 0 |
| [specs/service-catalog-management/us-008-publish-services-slots/checklists/requirements.md](<../../specs/service-catalog-management/us-008-publish-services-slots/checklists/requirements.md>) | untracked | 0 |
| [specs/service-catalog-management/us-008-publish-services-slots/plan.md](<../../specs/service-catalog-management/us-008-publish-services-slots/plan.md>) | untracked | 0 |
| [specs/service-catalog-management/us-008-publish-services-slots/spec.md](<../../specs/service-catalog-management/us-008-publish-services-slots/spec.md>) | untracked | 1; e.g. [specs/README.md](<../../specs/README.md>) |
| [specs/service-catalog-management/us-008-publish-services-slots/tasks.md](<../../specs/service-catalog-management/us-008-publish-services-slots/tasks.md>) | untracked | 0 |

## Historical SDLC planning and migration records

Old WBS/sprint/estimate narratives and migration history are not current implementation scope.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [docs/planning/definition-of-done.md](<../planning/definition-of-done.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/planning/feasibility-report.md](<../planning/feasibility-report.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/planning/preparation.md](<../planning/preparation.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/planning/product-backlog.md](<../planning/product-backlog.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/planning/stakeholder-analysis.md](<../planning/stakeholder-analysis.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/requirements/sprint-1.md](<../requirements/sprint-1.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/specification-migration.md](<../specification-migration.md>) | untracked | 1; e.g. [docs/README.md](<../README.md>) |

## Archived old documentation

Previous wording is retained only for traceability, not active requirements.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [docs/archive/shared-review-baseline/.specify/memory/constitution.md](<../archive/shared-review-baseline/.specify/memory/constitution.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/README.md](<../archive/shared-review-baseline/README.md>) | untracked | 5; e.g. [docs/README.md](<../README.md>) |
| [docs/archive/shared-review-baseline/docs/business/app-functionalities.md](<../archive/shared-review-baseline/docs/business/app-functionalities.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/business/business-description.md](<../archive/shared-review-baseline/docs/business/business-description.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/business/business-rules.md](<../archive/shared-review-baseline/docs/business/business-rules.md>) | untracked | 1; e.g. [docs/business/business-rules.md](<../business/business-rules.md>) |
| [docs/archive/shared-review-baseline/docs/business/open-points.md](<../archive/shared-review-baseline/docs/business/open-points.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/design/architecture.md](<../archive/shared-review-baseline/docs/design/architecture.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/design/database.md](<../archive/shared-review-baseline/docs/design/database.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/design/pipeline-and-stack.md](<../archive/shared-review-baseline/docs/design/pipeline-and-stack.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/design/ui-sketches.md](<../archive/shared-review-baseline/docs/design/ui-sketches.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/diagrams/classes.md](<../archive/shared-review-baseline/docs/diagrams/classes.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/diagrams/erd.md](<../archive/shared-review-baseline/docs/diagrams/erd.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/diagrams/sequences.md](<../archive/shared-review-baseline/docs/diagrams/sequences.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/diagrams/use-cases.md](<../archive/shared-review-baseline/docs/diagrams/use-cases.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/overview.md](<../archive/shared-review-baseline/docs/overview.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/requirements/outline.md](<../archive/shared-review-baseline/docs/requirements/outline.md>) | untracked | 0 |
| [docs/archive/shared-review-baseline/docs/requirements/srs.md](<../archive/shared-review-baseline/docs/requirements/srs.md>) | untracked | 1; e.g. [docs/requirements/srs.md](<../requirements/srs.md>) |
| [docs/archive/shared-review-baseline/docs/testing/test-plan.md](<../archive/shared-review-baseline/docs/testing/test-plan.md>) | untracked | 0 |

## Legacy diagram PNGs

Old raster figures; assess current inbound references before removal.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [docs/diagrams/architecture.png](<../diagrams/architecture.png>) | tracked | 0 |
| [docs/diagrams/class_booking.png](<../diagrams/class_booking.png>) | tracked | 0 |
| [docs/diagrams/class_trip.png](<../diagrams/class_trip.png>) | tracked | 0 |
| [docs/diagrams/deployment.png](<../diagrams/deployment.png>) | tracked | 0 |
| [docs/diagrams/erd_booking.png](<../diagrams/erd_booking.png>) | tracked | 0 |
| [docs/diagrams/erd_overview.png](<../diagrams/erd_overview.png>) | tracked | 0 |
| [docs/diagrams/erd_trip.png](<../diagrams/erd_trip.png>) | tracked | 0 |
| [docs/diagrams/seq_booking.png](<../diagrams/seq_booking.png>) | tracked | 0 |
| [docs/diagrams/seq_group.png](<../diagrams/seq_group.png>) | tracked | 0 |
| [docs/diagrams/seq_login.png](<../diagrams/seq_login.png>) | tracked | 0 |
| [docs/diagrams/seq_review.png](<../diagrams/seq_review.png>) | tracked | 0 |
| [docs/diagrams/state_booking.png](<../diagrams/state_booking.png>) | tracked | 0 |
| [docs/diagrams/ui_accounts.png](<../diagrams/ui_accounts.png>) | tracked | 0 |
| [docs/diagrams/ui_booking.png](<../diagrams/ui_booking.png>) | tracked | 0 |
| [docs/diagrams/ui_expense.png](<../diagrams/ui_expense.png>) | tracked | 0 |
| [docs/diagrams/ui_trip.png](<../diagrams/ui_trip.png>) | tracked | 0 |
| [docs/diagrams/usecase_booking.png](<../diagrams/usecase_booking.png>) | tracked | 0 |
| [docs/diagrams/usecase_trip.png](<../diagrams/usecase_trip.png>) | tracked | 0 |

## Generator for the removed design

Still generates Provider, Booking, Slot and simulated-checkout diagrams.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [tools/generate_diagrams.py](<../../tools/generate_diagrams.py>) | tracked | 0 |

## Review and comparison working records

Audit/change-review deliverables, not product user stories.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [docs/reviews/shared-chat-comparison.md](<shared-chat-comparison.md>) | untracked | 3; e.g. [README.md](<../../README.md>) |

## Current project documentation outside the Spec Kit tree

Business/requirements/design/testing context; not core story files but active specifications link here.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [docs/README.md](<../README.md>) | tracked | 1; e.g. [README.md](<../../README.md>) |
| [docs/business/app-functionalities.md](<../business/app-functionalities.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/business/business-description.md](<../business/business-description.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/business/business-rules.md](<../business/business-rules.md>) | tracked | 18; e.g. [docs/README.md](<../README.md>) |
| [docs/business/open-points.md](<../business/open-points.md>) | tracked | 17; e.g. [docs/README.md](<../README.md>) |
| [docs/business/scope-update.md](<../business/scope-update.md>) | untracked | 32; e.g. [README.md](<../../README.md>) |
| [docs/design/architecture.md](<../design/architecture.md>) | tracked | 13; e.g. [docs/README.md](<../README.md>) |
| [docs/design/database.md](<../design/database.md>) | tracked | 8; e.g. [docs/README.md](<../README.md>) |
| [docs/design/pipeline-and-stack.md](<../design/pipeline-and-stack.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/design/ui-sketches.md](<../design/ui-sketches.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/diagrams/classes.md](<../diagrams/classes.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/diagrams/erd.md](<../diagrams/erd.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/diagrams/sequences.md](<../diagrams/sequences.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/diagrams/use-cases.md](<../diagrams/use-cases.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/overview.md](<../overview.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/requirements/outline.md](<../requirements/outline.md>) | tracked | 2; e.g. [docs/README.md](<../README.md>) |
| [docs/requirements/srs.md](<../requirements/srs.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/testing/test-plan.md](<../testing/test-plan.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |
| [docs/working-with-specs.md](<../working-with-specs.md>) | tracked | 1; e.g. [docs/README.md](<../README.md>) |

## Repository support, not story specifications

README, agent rules, Git exclusions and the documentation checker support the repo.

| File | Git state | Current Markdown referrers |
|---|---|---|
| [.gitignore](<../../.gitignore>) | tracked | 0 |
| [AGENT.md](<../../AGENT.md>) | tracked | 3; e.g. [.specify/memory/constitution.md](<../../.specify/memory/constitution.md>) |
| [AGENTS.md](<../../AGENTS.md>) | tracked | 0 |
| [README.md](<../../README.md>) | tracked | 0 |
| [tools/validate_docs.py](<../../tools/validate_docs.py>) | tracked | 0 |

## Ignored Exports and Backups

The JSON inventory lists every file. Grouped folders/files below are local export or cache material, not active story specifications. Backups may contain unique uncommitted content; review provenance before deleting them.

| Group | Files | Git state |
|---|---|---|
| `ViVu-Documentation` | 35 | ignored-local |
| `ViVu-Documentation.zip` | 1 | ignored-local |
| `ViVu-Spec-Kit` | 168 | ignored-local |
| `ViVu-Spec-Kit.zip` | 1 | ignored-local |
| `build_vivu_spec.py` | 1 | ignored-local |
| `tools` | 1 | ignored-local |
| `vivu_online_diagrams.py` | 1 | ignored-local |

## Empty Directories

None observed.

## Tracked Paths Already Missing From the Working Tree

32 tracked paths are already absent locally, mostly the previous four bundled specification folders. They are existing working-tree deletions from migration, not new files removed by this scan. Their committed versions remain in Git history.

- `specs/001-accounts-trips/checklists/requirements.md`
- `specs/001-accounts-trips/contracts/openapi.json`
- `specs/001-accounts-trips/data-model.md`
- `specs/001-accounts-trips/plan.md`
- `specs/001-accounts-trips/quickstart.md`
- `specs/001-accounts-trips/research.md`
- `specs/001-accounts-trips/spec.md`
- `specs/001-accounts-trips/tasks.md`
- `specs/002-catalog-booking/checklists/requirements.md`
- `specs/002-catalog-booking/contracts/openapi.json`
- `specs/002-catalog-booking/data-model.md`
- `specs/002-catalog-booking/plan.md`
- `specs/002-catalog-booking/quickstart.md`
- `specs/002-catalog-booking/research.md`
- `specs/002-catalog-booking/spec.md`
- `specs/002-catalog-booking/tasks.md`
- `specs/003-collaboration-expenses/checklists/requirements.md`
- `specs/003-collaboration-expenses/contracts/openapi.json`
- `specs/003-collaboration-expenses/data-model.md`
- `specs/003-collaboration-expenses/plan.md`
- `specs/003-collaboration-expenses/quickstart.md`
- `specs/003-collaboration-expenses/research.md`
- `specs/003-collaboration-expenses/spec.md`
- `specs/003-collaboration-expenses/tasks.md`
- `specs/004-verified-reviews/checklists/requirements.md`
- `specs/004-verified-reviews/contracts/openapi.json`
- `specs/004-verified-reviews/data-model.md`
- `specs/004-verified-reviews/plan.md`
- `specs/004-verified-reviews/quickstart.md`
- `specs/004-verified-reviews/research.md`
- `specs/004-verified-reviews/spec.md`
- `specs/004-verified-reviews/tasks.md`

## Review Checklist

- [ ] Decide whether the target is core Spec Kit only, or Spec Kit plus necessary shared project documentation.
- [ ] Separate inactive feature material without reusing withdrawn IDs or losing historical decisions.
- [ ] Retire/rewrite the legacy PNG generator before anyone uses it for current diagrams.
- [ ] Review active inbound references before relocating any docs/ file or asset.
- [ ] Confirm backup/export retention before any deletion; preserve unique uncommitted source content.
- [ ] Update inventory, relative links, documentation indexes and checker after any approved cleanup.
- [ ] Keep the no-commit/no-push instruction until separately changed by the user.

## Limitations

The scan classifies repository files and local exports, not Git objects or remote/cloud documents. Markdown referrer counts cover current core/supporting Markdown links; they are not a proof that a file is unused by external tools, code-generated paths or the historical source packages. 27 identical-content groups were found across the scanned files; duplicate bytes alone do not justify removal. No live application test was executed.


## Subsequent user clarification

This report is a historical snapshot. The later 21 November 2026 evidence requirement reactivates US017–US018: reviews require a receipt/invoice or photo, without an internal booking. Current inventory has 17 active and 4 withdrawn stories; review-rating is active. Earlier blocked classifications and audit manifest hashes describe the pre-clarification state. See [current scope](../business/scope-update.md).
