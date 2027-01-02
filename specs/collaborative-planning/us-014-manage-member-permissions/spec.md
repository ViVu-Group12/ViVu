# US014 Enforce member permissions

Feature: [Collaborative Planning](../README.md)
Story ID: US014
Status: Implemented and locally verified on PostgreSQL 16 (US014-AC05 verified via synthetic FK pending US015–US016; see acceptance evidence)
Delivery: Sprint 3, Weeks 14–15

## User Story and Acceptance Scenarios

### US014 — Enforce member permissions (Priority: P1)

As a Trip Owner, I want to manage Editor and Viewer permissions, so that each companion can perform only authorized actions.

**Independent verification:** Editor saves Activity; Viewer itinerary and membership writes fail; removed member's next request fails.

**Requirement mapping:** FR18.
**Interface:** GET /trips/{tripId}/members and PATCH/DELETE /trips/{tripId}/members/{memberId}.

- **US014-AC01:** Given Editor membership, when I edit an Activity, then the server permits a valid itinerary update.
- **US014-AC02:** Given Viewer membership, when I directly modify the itinerary, invitations or membership via the API, then the server denies it. [US015](../../budget-expense-management/us-015-record-shared-expenses/spec.md) governs expense and budget writes.
- **US014-AC03:** Given a member I have deactivated, when they send another private Trip request, then access is denied.
- **US014-AC04:** Given the sole active Owner, when I try to demote or remove that Owner, then the server rejects the change.
- **US014-AC05:** Given a member with financial references, when I remove them, then they become inactive and historical shares remain.

## Business Context and Requirements

Requirements: FR18.
Read the feature [scope and shared rules](../README.md), [business rules](../../_shared/business/business-rules.md)
and [open decisions](../../_shared/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

- [user-management](../../user-management/README.md)
- [trip-itinerary-management](../../trip-itinerary-management/README.md)

## Success Criteria

Every US014-AC scenario is verified on an identified build with actual outcomes
recorded in [acceptance evidence](../acceptance-evidence.md) (US014-AC05 currently
verified against a test-only financial FK pending US015–US016 expense tables).
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence.
