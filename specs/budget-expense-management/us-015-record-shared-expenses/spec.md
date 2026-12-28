# US015 Record budget and shared expenses

Feature: [Budget and Expense Management](../README.md)
Story ID: US015
Status: Active scope; local API and UI acceptance passed on `feat/54-trip-budgets-expenses`. See [evidence](../acceptance-evidence.md).
Delivery: Local implementation verified on `feat/54-trip-budgets-expenses`

## User Story and Acceptance Scenarios

### US015 — Record budget and shared expenses (Priority: P1)

As a Trip Owner, I want to record who paid and which members share an expense, so that the group can understand actual spending and obligations.

**Independent verification:** Save amount/payer/participants, invalid sets, over-budget and Viewer writes.

**Requirement mapping:** FR19, FR22.
**Interface:** Budget and Expense writes.

- **US015-AC01:** Given valid active payer and nonempty active participant set, when I record a positive integer-VND expense, then Expense and all shares commit together.
- **US015-AC02:** Given a cross-Trip member or empty participant set, when I record an expense, then the server rejects it.
- **US015-AC03:** Given spending above budget, when I record a valid expense, then it is saved and over-budget status is shown.
- **US015-AC04:** Given Viewer or Editor membership, when I attempt a financial write, then the server denies the write.

## Business Context and Requirements

Requirements: FR19, FR22.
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

Every US015-AC scenario is verified on an identified build with actual outcomes
recorded in [acceptance evidence](../acceptance-evidence.md). NFR01–NFR06 and
relevant global test cases apply. Documentation checks are not application
acceptance evidence.
