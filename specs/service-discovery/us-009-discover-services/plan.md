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

## Sprint 3 Provider/Admin integration

Implement US009-AC04 through US009-AC06 under BR43-BR45 and the [Admin contract](../../admin-moderation/contracts/openapi.json). Use the current publication/visibility predicate, invalidate affected derivatives in the same transaction and recheck versions before serving cached or in-flight output. Record cross-role denial, changed eligibility and rollback evidence; application results are Not Run.

Verify US009-AC07 and US009-AC08 with linked and unlinked catalog fixtures. Assert one stable record, consistent effective fields across retrieval paths, and fallback after publication or link changes.

## Self-collected restaurant photos (issue #119)

Normalize the 19 embedded photos and the temporary Night BBQ image from the issue #58 attachment. Verify image bytes, orientation and dimensions, remove metadata and store JPEGs under the web public catalog directory. Keep the cleaned menu and stable identities separate from unverified map coordinates. Serve curated paths only for their corresponding public records. Verify all files, importer behavior and the Explore card and detail fallback.

Replay the catalog seed twice and check stable IDs and photos for 17 locations. Keep rows 13, 15 and 16 out of discovery. Verify that only six confirmed venue matches carry a Goong ID.
