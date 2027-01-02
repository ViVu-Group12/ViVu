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

## Unified Explore search (issue #118)

US009-AC09 through US009-AC17 passed [local fixture checks](../acceptance-evidence.md). The issue #119 dataset was checked separately in the same record. Live Goong suggestions remain unverified.

### Server

1. Build normalized search text from the effective public record: name, address, region, categories, place type labels and eligible restaurant menu item names. Fold case, Vietnamese diacritics and `đ` identically for the query and the stored or computed text. Apply matching and filters before totals and pagination. Withdrawn Provider content must stop matching immediately.
2. Resolve a bounded batch of at most five Goong place IDs against confirmed identities in the [data model](../data-model.md). Search all eligible records regardless of page and attach only the effective public record defined in the [story](spec.md). Do not disclose ineligible mappings.
3. Require a valid session and request limits on resolution. Validate upstream IDs and their number. Validate manual discovery filters on the catalog endpoint. Resolution is read-only and never creates a catalog record from Goong input.

Use the [map autocomplete contract](../../trip-itinerary-management/contracts/openapi.json) with explore=true. Resolve eligible identities in the API and apply current filters to the returned public records in Explore.

### Web

1. Use one active search field in compact and expanded Explore, sharing the query, manual filters and global language. Remove the Map search button and the Explore-only language toggle. Changing language must not clear or resubmit the search.
2. Request the catalog page and Goong suggestions in parallel. Render catalog results immediately, then add resolved suggestions. Cancel or ignore responses from superseded queries, filters and sessions.
3. Combine cards by catalog UUID. Keep catalog pagination independent of suggestions and removed copies.
4. Use one Detail component for catalog and Goong places. Load live reviews only for a catalog UUID. Show explicit unknown states for a Goong-only place.
5. Keep cards, pins and Detail on one selected identity. Add to Trip reuses the existing unsaved Activity draft with name and coordinates.

### Boundaries

Fixtures in issue #118 may contain synthetic confirmed identities but must not add unverified Goong IDs to the curated seed. Issue #119 supplies real photos and mapping evidence. Accept HTTPS Provider photos and the strict same-origin catalog JPEG paths defined in the contract. If the optional Hanoi dataset is absent, keep standard discovery available. Verify menu search and reviewed identity resolution against the seeded dataset separately. Do not import code from other open branches or closed PR #125.

### Verification

- Real PostgreSQL: names, regions, addresses, types and menu items with and without diacritics; `đ`/`d`; totals across pages; draft, hidden, archived and unapproved-parent menu text.
- Resolution: identity on a later page, text mismatch with matching filters, each failing filter, ineligible identity, ambiguous identity, two branches sharing a name, invalid or excess IDs, and missing or revoked session.
- Web: Goong empty, timeout, 429 and unavailable; resolver and catalog failures; out-of-order responses; a further page containing only copies; language change with an active query; retained US019 filters and exclusions.
- Detail and planning: missing photo, menu, price and contact; no review request for a Goong-only place; publication withdrawn between search and Detail; map synchronization; draft cancellation with no Trip change.
- Browser: one complete search, Detail and draft journey for each source with mocked Goong. Record any live Goong check separately.

## Self-collected restaurant photos (issue #119)

Normalize the 19 embedded photos and the temporary Night BBQ image from the issue #58 attachment. Verify image bytes, orientation and dimensions, remove metadata and store JPEGs under the web public catalog directory. Keep the cleaned menu and stable identities separate from unverified map coordinates. Serve curated paths only for their corresponding public records. Verify all files, importer behavior and the Explore card and detail fallback.

Replay the catalog seed twice and check stable IDs and photos for 17 locations. Keep rows 13, 15 and 16 out of discovery. Verify that only six confirmed venue matches carry a Goong ID.
