# Plan for US007 Review an order for places I selected

## Scope

Implement only [this story](spec.md) under FR26–FR27. Priority P2; delivery: Pending OP13 refinement; no sprint or estimate assigned.
Do not treat the feature's other stories as additional acceptance requirements.

## Architecture and Data

Follow [system architecture](../../../docs/design/architecture.md) and the feature
[data model](../data-model.md). Keep validation/resource policies in the backend;
controllers delegate business transactions to services and repositories. The
React/TypeScript, NestJS and PostgreSQL stack remains subject to OP01 approval.

## Interfaces and UI

Use the operations named in [spec.md](spec.md) from the shared
[OpenAPI contract](../contracts/openapi.json). Return explicit validation,
permission and conflict errors. Provide loading/empty/success/error UI states;
server authorization remains authoritative even when buttons are hidden.

## Verification

Select existing day Activities A/B/C, request a preview, reject it, then confirm a valid preview; try invalid model IDs, stale versions, Viewer access and service failure.

Run all US007-AC scenarios. Use real PostgreSQL for transaction, constraint and
concurrency claims and E2E checks for the UI flow. Results remain Not Run until
actual evidence is captured. Follow [tasks.md](tasks.md) for story-scoped work.

## Integration and Delivery

Confirm shared decisions and migrations before starting. Use repeatable seed,
incremental migrations and prior-data upgrade checks; never reset staging as an
upgrade strategy. Record cross-story dependencies in the feature README.

## Manual-first Assistance

The user chooses existing same-day Activities. The LLM returns a read-only exact-ID
permutation and advisory route hints, never destinations or a whole Trip. Preview
failure/dismissal does not write. Apply only after explicit authorized confirmation,
locking the day and checking itineraryVersion. Preserve unselected entries and all
dates/times. Manual reorder remains usable without an LLM. OP13 vendor, routing
data and scheduling remain open.
