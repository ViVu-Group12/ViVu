> Scope precedence: [Current product scope](business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; evidence-required reviews replace the old booking gate.

# ViVu Documentation

Project-wide documentation for Group 12. Feature-specific user stories, plans,
tasks and contracts are maintained separately in [`../specs/`](../specs/README.md).

## Document map

Start with [the shared-chat comparison and review checklist](reviews/shared-chat-comparison.md)
and [current story status inventory](../specs/inventory.json). Planning files retain
the original historical schedule; they do not restore withdrawn work. Previous
wording is retained in [the archived review baseline](archive/shared-review-baseline/README.md).

| Area | Documents |
|---|---|
| Overview | [Product and team](overview.md) |
| Business | [Scope and processes](business/business-description.md), [rules](business/business-rules.md), [functions](business/app-functionalities.md), [open points](business/open-points.md) |
| Preparation | [Preparation](planning/preparation.md), [feasibility](planning/feasibility-report.md), [stakeholders](planning/stakeholder-analysis.md) |
| Planning | [Backlog and WBS](planning/product-backlog.md), [Definition of Done](planning/definition-of-done.md) |
| Requirements | [Outline](requirements/outline.md), [Sprint 1](requirements/sprint-1.md), [SRS and use cases](requirements/srs.md) |
| Design | [Architecture and API](design/architecture.md), [database](design/database.md), [UI sketches](design/ui-sketches.md), [pipeline and stack](design/pipeline-and-stack.md) |
| Diagrams | [Use cases](diagrams/use-cases.md), [classes](diagrams/classes.md), [sequences](diagrams/sequences.md), [ERD](diagrams/erd.md) |
| Verification | [Test plan](testing/test-plan.md), [acceptance coverage](testing/acceptance-criteria.md) |
| Workflow | [Working with specifications](working-with-specs.md) |

## Sources and status

The product sources are `Topic Proposal.docx` and `ViVu_12__Agile_Plan (1).xlsx`.
The source files are retained outside this repository; the Markdown records their
relevant scope and estimates. The LMS example supplies structure, not ViVu rules.
Open decisions are proposals; tests are planned until execution evidence exists.

The online version is available in the [Group 12 Google Doc](https://docs.google.com/document/d/1yr5mkyK0ItnlC58QZe-7udqvTQ9hyFB9I7ANAomt2gE).
Repository files and the online document are not automatically synchronized.

See the [specification migration map](specification-migration.md) for the current
`specs/<feature>/us-xxx-<story>/` structure and the original US001–US018 identifier mapping.
The current inventory extends through US021 and explicitly distinguishes active,
withdrawn and blocked stories.
