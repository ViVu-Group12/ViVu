# Plan for US007 Review an order for places I selected

## Scope
Implement only [this story](spec.md) under FR26–FR27. Priority P2; local API and UI verification passed on `feat/35-itinerary-order-preview` (OP13 live vendor deployment configuration remains open).

## Architecture & Interfaces
- System architecture & delivery rules: [architecture](../../_shared/design/architecture.md) and [working-with-specs](../../_shared/working-with-specs.md).
- Entity constraints: [data model](../data-model.md).
- API contract: [OpenAPI contract](../contracts/openapi.json).

## Verification Target
Select existing day Activities A/B/C, request a preview, reject it, then confirm a valid preview; try invalid model IDs, stale versions, Viewer access and service failure.
Run all US007-AC scenarios and track tasks in [tasks.md](tasks.md).

## Manual-first Assistance
The user chooses existing same-day Activities. The LLM returns a read-only exact-ID
permutation and advisory route hints, never destinations or a whole Trip. Preview
failure/dismissal does not write. Apply only after explicit authorized confirmation,
locking the day and checking itineraryVersion. Preserve unselected entries and all
dates/times. Manual reorder remains usable without an LLM. OP13 vendor, routing
data and scheduling remain open.
