# US017 Submit a review

Feature: [Review and Rating](../README.md)
Story ID: US017
Status: ACTIVE — reviews with optional attachments; no internal booking dependency.
Delivery: revised estimate pending.

## User Story and Acceptance Scenarios

### US017 — Submit a review (Priority: P1)

As an authenticated Traveler, I want to choose whether to submit a review and rating without mandatory evidence, so that I can share my experience without creating an itinerary or providing a receipt or photo.

**Independent verification:** Exercise no-upload submission, omitted/empty attachment lists, skip-review flows, optional owned/foreign uploads and public/nonpublic fixtures; record actual outcomes.

**Requirement mapping:** FR23; BR25–BR26 and BR39–BR40.
**Interface:** POST /discovery/{recordId}/reviews; optional uploads use POST /discovery/{recordId}/review-evidence.

- **US017-AC01:** Given an authenticated Traveler and an available discovery record, when the Traveler submits valid review text and an integer rating from 1 to 5 without evidence or a matching itinerary Activity, then the review submission is stored without a proof, Activity or booking prerequisite.
- **US017-AC02:** Given valid review text and rating, when the authenticated Traveler omits evidenceIds or supplies an empty list, then the review submission succeeds without an evidence-required error.
- **US017-AC03:** Given unfinished evidence, another user's evidence or evidence bound to another record, when it is attached, then the server rejects the submission without exposing the private file.
- **US017-AC04:** Given an unsupported, corrupt or oversized optional attachment under the configured upload policy, when it is uploaded, then the upload is rejected and the Traveler can still submit a valid review without attaching it.
- **US017-AC05:** Given an unauthenticated request or a rating outside integer 1–5, when it is submitted, then it is rejected without creating a review.
- **US017-AC06:** Given the same submission key and payload are retried concurrently, when the server processes them, then at most one review is created and the retry receives the same outcome; a changed payload with that key is rejected.
- **US017-AC07:** Given a review has evidence attached, when its status or confirmation is displayed, then the interface distinguishes submission from publication and does not claim a verified purchase or authentic visit solely from attachment presence.
- **US017-AC08:** Given private receipts or photos, when public review reads, logs or AI-summary inputs are produced, then receipts, PDFs, unconsented photos, private storage URLs and sensitive receipt details are excluded; only author-consented `PHOTO` images may be served publicly on `PUBLISHED` reviews, and private evidence access requires author ownership (Admin moderation alone does not grant private attachment access pending OP20).

- **US017-AC09:** Given a Traveler who does not want to review, when they use discovery or itinerary features and skip reviewing, then those features remain usable and no review or rating is created.
- **US017-AC10:** Given an empty review body or an invalid discovery record, when the Traveler submits with or without optional attachments, then the request is rejected without creating a review or public rating.

## Business Context and Requirements

Reviewing is optional. Authenticated Travelers may review an available discovery record without evidence, a booking or an itinerary Activity. Receipts/invoices and photos are optional attachments. Attachment presence does not establish authenticity. Publication/moderation rules, supported formats and size/count limits, review length, repeat-visit rules and retention require explicit decisions before implementation; they are not reasons to restore the old booking gate.

Read [scope authority](../../_shared/business/scope-update.md), [business rules](../../_shared/business/business-rules.md) and [open decisions](../../_shared/business/open-points.md).

## Data and Interfaces

See the shared [data model](../data-model.md) and proposed [API contract](../contracts/openapi.json). Author identity is derived from the session. Uploads start private. Only photos explicitly selected in `publicEvidenceIds` may appear on a published review. The public attachment endpoint serves re-encoded images without source metadata. Receipts, PDFs and unselected photos remain owner-only.

## Dependencies

- [user-management](../../user-management/README.md)
- [service-discovery](../../service-discovery/README.md)

## Success Criteria

Every US017-AC scenario must be verified on an identified build with actual outcomes. See [acceptance evidence](../acceptance-evidence.md) for application test results.
