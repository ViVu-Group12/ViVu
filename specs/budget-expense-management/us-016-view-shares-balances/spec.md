# US016 See accurate shares and balances

Feature: [Budget and Expense Management](../README.md)
Story ID: US016
Status: Active scope. Revised expense permissions passed local API, UI and targeted browser checks.
Delivery: [#116](https://github.com/ViVu-Group12/ViVu/issues/116). See [local results](../acceptance-evidence.md).

## User Story and Acceptance Scenarios

### US016 — See accurate shares and balances (Priority: P1)

As an active Trip member, I want to see exact expense shares and balances, so that I know what I paid and what I owe or should receive.

**Independent verification:** Allocate 100000/3 and 2/3; edit/delete Expense and deactivate a historical participant.

**Requirement mapping:** FR20–FR22.
**Interface:** GET /trips/{tripId}/expenses; GET /trips/{tripId}/balances.

- **US016-AC01:** Given 100000 VND split across three ascending member IDs, when shares are allocated, then they are 33334, 33333 and 33333.
- **US016-AC02:** Given 2 VND shared among three ordered members, when shares are allocated, then they are 1, 1 and 0.
- **US016-AC03:** Given all Trip expenses and active Owner, Editor or Viewer membership, when I view balances, then paid minus allocated is shown and group balances sum to zero.
- **US016-AC04:** Given a membership change after Expense creation, when I view history, then stored historical shares have not been recalculated.
- **US016-AC05:** Given an Expense edit or deletion, when an authorized member under [US015](../us-015-record-shared-expenses/spec.md) saves it, then shares and totals update atomically.

## Business Context and Requirements

Requirements: FR20–FR22.
Read the feature [scope and shared rules](../README.md), [business rules](../../_shared/business/business-rules.md)
and [open decisions](../../_shared/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

- [trip-itinerary-management](../../trip-itinerary-management/README.md)
- [collaborative-planning](../../collaborative-planning/README.md)

## Success Criteria

Every US016-AC scenario is verified on an identified build with actual outcomes
recorded in [acceptance evidence](../acceptance-evidence.md). NFR01–NFR06 and
relevant global test cases apply. Documentation checks are not application
acceptance evidence.
