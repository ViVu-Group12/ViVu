# Plan for US004 Update or delete my Trip safely

## Scope
Implement only [this story](spec.md) under FR03, FR06. Priority P1; delivery: Sprint 1, Weeks 10–11.

## Architecture & Interfaces
- System architecture & delivery rules: [architecture](../../_shared/design/architecture.md) and [working-with-specs](../../_shared/working-with-specs.md).
- Entity constraints: [data model](../data-model.md).
- API contract: [OpenAPI contract](../contracts/openapi.json).

## Verification Target
Shorten Trip around an existing Activity, submit stale version and delete a Trip while another Trip exists.
Run all US004-AC scenarios and track tasks in [tasks.md](tasks.md).

## Issue #90 (US004-AC08)

Fetch GET /trips/{tripId} before editing. Preserve the locked version check on PATCH and distinguish a stale version from date or timezone conflicts. Keep local changes available for review against current details without retrying a write automatically.
