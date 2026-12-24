# US007 Review an order for places I selected

Feature: [Trip and Itinerary Management](../README.md)
Story ID: US007
Status: Active scope; local API and UI verification passed (open OP13 live deployment vendor config remains open)
Delivery: Local implementation verified on `feat/35-itinerary-order-preview`

## User Story and Acceptance Scenarios

### US007 — Review an order for places I selected (Priority: P2)

As a Trip Owner or Editor, I want to request an ordering or route preview for activities I explicitly selected, so that I can refine my own plan while keeping the final travel decisions.

**Independent verification:** Select existing day Activities A/B/C, request a preview, reject it, then confirm a valid preview; try invalid model IDs, stale versions, Viewer access and service failure.

**Requirement mapping:** FR26–FR27.
**Interface:** POST /trips/{tripId}/days/{dayId}/ordering-suggestions; PATCH /trips/{tripId}/days/{dayId}/activity-order.

- **US007-AC01:** Given no selected Activities or only a free-form trip prompt, when I request assistance, then the request is rejected and no destination or Activity is generated.
- **US007-AC02:** Given selected existing A/B/C from one authorized TripDay, when I request assistance, then the preview contains exactly A/B/C once each and saved data is unchanged.
- **US007-AC03:** Given output with an unknown, omitted or duplicate ID, when the API validates it, then it rejects the output without changing the itinerary.
- **US007-AC04:** Given a valid preview, when I dismiss it or the model service fails, then manual planning remains usable and no order is saved.
- **US007-AC05:** Given a current valid preview and write permission, when I explicitly confirm it, then selected positions change atomically while all unselected entries, dates and times remain unchanged.
- **US007-AC06:** Given a stale day version, Viewer permission or a foreign day, when I request or apply assistance, then the server rejects the operation without mutation.
- **US007-AC07:** Given manual planning without an available LLM, when I reorder Activities manually, then the same authorized version-checked order operation remains available.

Delivery note: this story follows the user scope correction of 20 November 2026; its sprint, WBS and story points are not yet allocated. P2 is relative backlog priority, not a release waiver for its safety requirements.

## Business Context and Requirements

Requirements: FR26–FR27.
Read the feature [scope and shared rules](../README.md), [business rules](../../_shared/business/business-rules.md)
and [open decisions](../../_shared/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

- [user-management](../../user-management/README.md)

## Success Criteria

Every US007-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. Local and mocked-provider API/UI results are
recorded in [acceptance evidence](../acceptance-evidence.md); live OP13 vendor
deployment configuration remains open and no production deployment is claimed.
