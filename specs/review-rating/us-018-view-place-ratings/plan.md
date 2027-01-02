# Plan for US018 View place reviews and ratings

Implement only [this story](spec.md) under FR24. Priority P1; revised estimate pending.

## Decisions and Design

Resolve the shared [open decisions](../../_shared/business/open-points.md) before implementing affected publication, file validation or retention behavior. Keep evidence files private, derive ownership server-side and bind completed uploads to the intended record. No booking gate or automatic authenticity badge.

For reads, filter by publication/access policy before calculating distinct count and mean. Attachment presence and itinerary membership do not determine eligibility. Include eligible reviews without proof. Invalidate dependent summary evidence when public reviews change. Keep any optional attachments private.


## Validation

Run all US018-AC scenarios, including negative permissions and failure paths. Record build, environment, actual outcomes and evidence. No implementation or passing application test is claimed.

## Sprint 3 Provider/Admin integration

Implement US018-AC06 through US018-AC08 under BR43-BR45 and the [Admin contract](../../admin-moderation/contracts/openapi.json). Use the current publication/visibility predicate, invalidate affected derivatives in the same transaction and recheck versions before serving cached or in-flight output. Record cross-role denial, changed eligibility and rollback evidence; application results are Not Run.

## Issue #89 (US018-AC09)

Look up the destination by its local catalog name and region on demand. Reuse CatalogReviews for the returned UUID. Reset the lookup when switching destinations and offer retry on recoverable errors. Forward 401 responses to the session handler for the active destination, including review submission and summary requests. Exercise the shared catalog importer in the isolated browser database.
