# Plan for US009 Source-backed Manual Discovery

## Scope
Implement only [this story](spec.md) under revised FR09. Priority P1; revised delivery and estimates remain pending.

## Architecture & Interfaces
- System architecture & delivery rules: [architecture](../../_shared/design/architecture.md) and [working-with-specs](../../_shared/working-with-specs.md).
- Entity constraints: [data model](../data-model.md).
- API contract: [OpenAPI contract](../contracts/openapi.json).

## Verification Target
Search source-backed destinations, foods, restaurants and hotels with manual filters.
Expose provenance and unknown evidence. Share hard-exclusion behavior with US019;
do not depend on Provider publication, Service inventory or Slot availability.
Run all US009-AC scenarios and track tasks in [tasks.md](tasks.md).
