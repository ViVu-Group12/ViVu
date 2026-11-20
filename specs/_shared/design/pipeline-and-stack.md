# Current Pipeline and Technology Decisions

Stack remains a proposal: React/TypeScript, NestJS and PostgreSQL; validate actual
versions on implementation. LLM vendor, source/curation, routing data, cost/latency,
query retention and revised sprint estimates remain open.

## Product Pipelines

1. User-managed Trip → manually chosen Activities → overlap warnings → optional exact-selection
   ordering preview → explicit confirmation/manual reorder with fresh authorization/version check.
2. Manual or natural-language discovery → visible editable filters → schema validation and
   deterministic hard exclusions → source-backed results with explicit uncertainty.
3. Establishment detail → validated website/call action chosen by user → external navigation.
   No reservation confirmation, status tracking, inventory, checkout or payment is created.
4. Authorized review evidence → deduplicate/version → aspect-level summary → validate source claims
   → overview/pros/cons/notable details with coverage; retain original access on failure.
5. Owner-entered expenses → exact equal allocations → reconciled balances; no contact-triggered expense.

## Development and Verification

Story/FR → contract/model refinement → implementation → review/checks → actual
staging and acceptance evidence. This review performs documentation checks only.
Do not transfer removed booking story points to new LLM work or claim performance
from old benchmarks. Commit/push/cloud updates are not authorized by this review.
