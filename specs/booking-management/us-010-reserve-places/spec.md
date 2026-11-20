# US010 Reserve places reliably

Feature: [Booking Management](../README.md)
Story ID: US010
Status: WITHDRAWN — Removed Provider/internal booking scope; historical only, do not implement.
Delivery: not scheduled for active implementation

## User Story and Acceptance Scenarios

### US010 — Reserve places reliably (Priority: P1)

As a Traveler, I want to book an open future Slot using simulated checkout, so that my selected places are reserved exactly once.

**Independent verification:** Two distinct requests contend for one last place; retry a successful request key.

**Requirement mapping:** FR10–FR12, FR15.
**Interface:** POST /bookings with Idempotency-Key.

- **US010-AC01:** Given sufficient remaining places, when simulated checkout succeeds, then CONFIRMED Booking and capacity allocation commit together.
- **US010-AC02:** Given a failed simulated checkout, when I submit the reservation, then no Booking or capacity hold is created.
- **US010-AC03:** Given exactly one remaining place, when two Travelers submit concurrent requests for one place, then exactly one request succeeds.
- **US010-AC04:** Given a prior successful key/payload, when I retry after a lost response, then the same Booking is returned without another allocation.
- **US010-AC05:** Given a used key, when I submit a different payload with it, then a conflict is returned.
- **US010-AC06:** Given a changed Service price after booking, when I view my Booking, then its saved unit price and total remain unchanged.

## Business Context and Requirements

Requirements: FR10–FR12, FR15.
Read the feature [scope and shared rules](../README.md), [business rules](../../../docs/business/business-rules.md)
and [open decisions](../../../docs/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

- [user-management](../../user-management/README.md)
- [service-catalog-management](../../service-catalog-management/README.md)

## Success Criteria

Every US010-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. No implementation or passing test result is claimed.
