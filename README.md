# ViVu Travel Planning and Booking Platform

Software Engineering project, Group 12. ViVu brings together private trip
itineraries, group collaboration, Provider services, simulated reservations,
shared expenses and verified reviews.

## Documentation

- [Project documentation](docs/README.md): business rules, stakeholders,
  requirements, architecture, data design, diagrams and test planning.
- [Feature specifications](specs/README.md): user stories, acceptance scenarios,
  technical plans, tasks, data models, contracts and checklists.
- [Project constitution](.specify/memory/constitution.md): development and quality principles.
- [Repository rules](AGENT.md): branch names, commits and documentation conventions.
- [Online specification](https://docs.google.com/document/d/1yr5mkyK0ItnlC58QZe-7udqvTQ9hyFB9I7ANAomt2gE):
  the Google Docs version; synchronization with this repository is manual.

## MVP and delivery

Preparation is Week 9; Sprint 1 (Weeks 10–11) delivers accounts and trip planning;
Sprint 2 (Weeks 12–13) delivers catalog and capacity-safe booking; Sprint 3
(Weeks 14–15) delivers collaboration, expenses and verified reviews; Week 16 is
final acceptance. Basic Provider/Admin dashboards are optional.

Checkout is simulated and does not collect real payments. Detailed policy and
stack decisions remain proposals until the team resolves the
[open points](docs/business/open-points.md). This repository currently contains
specifications and documentation, not an implemented application or passing
application test results.

## Repository layout

```text
docs/                       Project-wide requirements, design and test planning
specs/                      Feature-specific user stories and implementation plans
.specify/memory/             Project constitution
tools/                      Diagram generator and documentation validation
AGENT.md                    Canonical repository working rules
AGENTS.md                   Agent entry point
```

## Team workflow

Use feature branches and Conventional Commits. Branch format is
`<type>/<short-description>` or `<type>/<issue-number>-<short-description>` when
an issue already exists. Examples: `docs/vivu-specifications`,
`feat/12-trip-planner`. Branch names must not contain `codex`.

Track assigned work through Todo → In Progress → In Review → Done. Remote PRs
require one approval; reference the actual issue with a closing keyword when
applicable. Merge with a merge commit so the topic branch remains visible in
history. An explicit request for a local merge may be completed locally without
inventing an issue or reviewer approval. Pushes are separate from local merges.

## Documentation checks

Run `python tools/validate_docs.py` with a Python 3 environment. It checks local
Markdown links, specification structure and story/task traceability; it does not
execute application acceptance tests. Diagram regeneration additionally requires
Pillow and Arial fonts, or adjusted font paths in `tools/generate_diagrams.py`.
