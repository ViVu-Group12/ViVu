# Current Requirements Outline

Authority: [scope amendment](../business/scope-update.md).

## Functional Disposition

| Requirements | Status |
|---|---|
| FR01–FR02 | Active accounts/sessions; registration assigns Traveler; no Provider role. |
| FR03–FR06 | Active private Trips/Activities and overlap/version safeguards. |
| FR07–FR08, FR10–FR15 | Withdrawn Provider catalog, slot inventory and booking lifecycle. |
| FR09 | Revised: source-backed manual discovery of destinations/foods/establishments. |
| FR16–FR18 | Active collaboration and membership permissions. |
| FR19–FR22 | Active budgets, exact equal shares and member balances. |
| FR23–FR24 | Active evidence-required review submission and eligible public ratings; receipt/invoice or photo, no Booking gate. |
| FR25 | Optional Admin reporting only; metrics/implementation remain open. |
| FR26–FR27 | Active bounded ordering preview and explicitly confirmed/manual order writes. |
| FR28 | Active natural-language query interpretation plus deterministic source-backed retrieval. |
| FR29 | Active validated external contacts; never reservations or booking tracking. |
| FR30 | Active evidence-linked summaries with symmetric decision-relevant highlights. |

## Quality Requirements

- NFR01: enforce roles, ownership, active membership and parent-child resource links server-side.
- NFR02: atomic Trip/membership/expense/order changes; stale versions conflict; no AI/search/contact write side effects.
- NFR03: performance/error/cost targets for discovery and each LLM flow require new measurement and approval;
  the previous booking benchmark is historical and is not a replacement target.
- NFR04: responsive accessible UI with explicit unknown, empty, clarification and failure states.
- NFR05: hashed credentials, server sessions, CSRF/HTTPS/rate limits, minimal secret-free logs;
  untrusted prompts/evidence never grant instructions or persistence authority.
- NFR06: incremental migrations, repeatable seeds, fresh startup and recovery evidence.

All application tests are Not Run; technical choices, data sources and revised
estimates remain open as described in Open Points.
