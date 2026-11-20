# US017 Submit a review with evidence

Feature: [Review and Rating](../README.md)
Story ID: US017
Status: ACTIVE — evidence-required reviews; no internal booking dependency.
Delivery: revised estimate pending.

## User Story and Acceptance Scenarios

### US017 — Submit a review with evidence (Priority: P1)

As an authenticated Traveler, I want to submit a review and rating with a receipt/invoice or photo as supporting evidence, so that I can share my experience without an internal booking.

**Independent verification:** Exercise the scenarios below with owned and foreign evidence, public/nonpublic fixtures and recorded actual outcomes.

**Requirement mapping:** FR23; BR25–BR26 and BR39–BR40.
**Interface:** POST /discovery/{recordId}/review-evidence and POST /discovery/{recordId}/reviews.

- **US017-AC01:** Given an authenticated Traveler and an available discovery record, when the Traveler submits a valid rating and review with at least one completed receipt/invoice or visit-photo upload, then a review submission linked to that record and its evidence is stored without requiring an internal booking.
- **US017-AC02:** Given no evidence or an unfinished upload, when a review is submitted, then it is rejected with an actionable evidence-required error and no review is created.
- **US017-AC03:** Given another user's evidence or evidence bound to another record, when it is attached, then the server rejects the submission without exposing the private file.
- **US017-AC04:** Given an unsupported, corrupt or oversized file under the configured upload policy, when it is uploaded, then it is rejected and cannot satisfy the evidence requirement.
- **US017-AC05:** Given an unauthenticated request or a rating outside integer 1–5, when it is submitted, then it is rejected without creating a review.
- **US017-AC06:** Given the same submission key and payload are retried concurrently, when the server processes them, then at most one review is created and the retry receives the same outcome; a changed payload with that key is rejected.
- **US017-AC07:** Given a review has evidence attached, when its status or confirmation is displayed, then the interface distinguishes submission from publication and does not claim a verified purchase or authentic visit solely from attachment presence.
- **US017-AC08:** Given private receipts or photos, when public review reads, logs or AI-summary inputs are produced, then raw files, private storage URLs and sensitive receipt details are excluded; evidence access requires author ownership or explicit reviewer authorization.

- **US017-AC09:** Given a review submitted with a receipt/invoice alone and another submitted with a relevant visit photo alone, when each passes the configured validation policy, then either evidence type independently satisfies the minimum attachment requirement.
- **US017-AC10:** Given an empty review body or an invalid discovery record, when I submit with otherwise valid proof, then the request is rejected without creating a review or public rating.

## Business Context and Requirements

The user requires supporting evidence such as a receipt/invoice or photo. Attachment presence does not establish authenticity. Publication/moderation rules, supported formats and size/count limits, review length, repeat-visit rules and retention require explicit decisions before implementation; they are not reasons to restore the old booking gate.

Read [scope authority](../../../docs/business/scope-update.md), [business rules](../../../docs/business/business-rules.md) and [open decisions](../../../docs/business/open-points.md).

## Data and Interfaces

See the shared [data model](../data-model.md) and proposed [API contract](../contracts/openapi.json). Author identity is derived from the session. Public review text and private supporting attachments have separate access boundaries.

## Dependencies

- [user-management](../../user-management/README.md)
- [service-discovery](../../service-discovery/README.md)

## Success Criteria

Every US017-AC scenario must be verified on an identified build with actual outcomes. Application tests are Not Run; documentation validation is not application acceptance evidence.
