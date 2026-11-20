# US019 Search using natural language

Status: Draft; application tests Not Run. Delivery and estimates pending.

## User Story and Acceptance Scenarios

### US019 - Search using natural language (Priority: P1)

As a Traveler or visitor, I want to describe regional food and establishment preferences with allergy exclusions, so that I can inspect relevant source-backed options.

**Independent verification:** Exercise each scenario with seeded source-backed records and failure cases.

- **US019-AC01:** Given a regional-specialty request with an explicit allergen exclusion, when I submit the query, then interpreted region and allergy filters are displayed and known conflicting records are excluded.
- **US019-AC02:** Given missing ingredient or cross-contact evidence, when results are displayed, then unknown information is labeled and no allergy-safe guarantee is shown.
- **US019-AC03:** Given an ambiguous allergy constraint, when interpretation is uncertain, then the interface requests clarification without silently relaxing the constraint.
- **US019-AC04:** Given no evidence-backed matches, when I search, then an empty or unknown result is explained without invented matches.
- **US019-AC05:** Given invalid model filters or IDs or injected catalog instructions, when the server validates output, then invalid output is rejected and no itinerary mutation occurs.
- **US019-AC06:** Given an unavailable LLM, when I use structured filters, then manual discovery remains available.

## Scope and Requirements

See [current scope](../../_shared/business/scope-update.md), FR28 / BR33-BR34. This story does not authorize itinerary mutation or internal booking.
