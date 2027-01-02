# US018 View place reviews and ratings

Feature: [Review and Rating](../README.md)
Story ID: US018
Status: ACTIVE — reviews with optional attachments; no internal booking dependency.
Delivery: revised estimate pending.

## User Story and Acceptance Scenarios

### US018 — View place reviews and ratings (Priority: P1)

As a visitor comparing places, I want to read eligible public reviews with their average rating and sample size, so that I can evaluate feedback in context.

**Independent verification:** Exercise public/nonpublic fixtures including eligible reviews without attachments or itinerary Activities; verify distinct counts, means and optional attachment privacy with recorded actual outcomes.

**Requirement mapping:** FR24; BR25–BR26 and BR39–BR40.
**Interface:** GET /discovery/{recordId}/reviews.

- **US018-AC01:** Given two eligible public reviews rated 4 and 5 with no attachments and no itinerary Activities, when I read their discovery record reviews, then both reviews are included with average 4.5 and distinct count 2 regardless of missing proof or Activities.
- **US018-AC02:** Given two eligible public reviews with ratings 4 and 5, when I view the record, then the mean is 4.5 and the distinct review count is 2.
- **US018-AC03:** Given submitted but nonpublic, hidden or rejected reviews, when I read public reviews and aggregates, then those reviews and their ratings are excluded under the explicit publication policy.
- **US018-AC04:** Given a public review with attached proof, when I read it, then I can read the permitted review text, rating, and any author-consented public `PHOTO` images without receiving private receipts/PDFs, unconsented photos, or a misleading verified-purchase badge.
- **US018-AC05:** Given a record is unavailable to the caller or an eligible review is removed, when reviews are read again, then access restrictions apply and aggregates and summary evidence are refreshed or invalidated.

- **US018-AC06:** Given eligible public reviews rated 4 and 5, when Admin hides the review rated 5 under US027, then the public mean becomes 4 and distinct count becomes 1 without private proof disclosure.
- **US018-AC07:** Given no eligible reviews after moderation, when I request ratings, then return count zero and an unrated null mean rather than a stale aggregate.
- **US018-AC08:** Given an otherwise eligible review hidden by Admin, when Admin restores it with a reason and current version, then include it exactly once and invalidate summaries against the new review-set version.

- **US018-AC09:** Given a curated destination, when I choose View Reviews, then one unambiguous live destination opens the shared reviews panel and an unmatched or ambiguous result offers Explore without binding reviews to an example ID. Given a signed-in traveler whose session expires, when the active catalog lookup, review request or summary returns 401, then the application prompts for sign-in again. An abandoned lookup cannot end a later session.

## Business Context and Requirements

Reviewing is optional. Authenticated Travelers may review an available discovery record without evidence, a booking or an itinerary Activity. Receipts/invoices and photos are optional attachments. Attachment presence does not establish authenticity. Publication/moderation rules, supported formats and size/count limits, review length, repeat-visit rules and retention require explicit decisions before implementation; they are not reasons to restore the old booking gate.

Read [scope authority](../../_shared/business/scope-update.md), [business rules](../../_shared/business/business-rules.md) and [open decisions](../../_shared/business/open-points.md).

## Data and Interfaces

See the shared [data model](../data-model.md) and proposed [API contract](../contracts/openapi.json). Author identity is derived from the session. Uploads start private. Only photos explicitly selected in `publicEvidenceIds` may appear on a published review. The public attachment endpoint serves re-encoded images without source metadata. Receipts, PDFs and unselected photos remain owner-only.

## Dependencies

- [user-management](../../user-management/README.md)
- [service-discovery](../../service-discovery/README.md)

## Success Criteria

Every US018-AC scenario must be verified on an identified build with actual outcomes. See [acceptance evidence](../acceptance-evidence.md) for application test results.
