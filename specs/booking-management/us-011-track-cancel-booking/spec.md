# US011 Track and cancel my Booking

Feature: [Booking Management](../README.md)
Story ID: US011
Status: WITHDRAWN — Removed Provider/internal booking scope; historical only, do not implement.
Delivery: not scheduled for active implementation

## User Story and Acceptance Scenarios

### US011 — Track and cancel my Booking (Priority: P1)

As a booking Traveler, I want to view my reservations and cancel before a Slot starts, so that I can manage my own travel commitments.

**Independent verification:** Read from a foreign user, cancel before/at start and repeat cancel.

**Requirement mapping:** FR13–FR15.
**Interface:** GET /bookings; GET /bookings/{bookingId}; POST /bookings/{bookingId}/cancel.

- **US011-AC01:** Given my CONFIRMED Booking before start, when I cancel, then it becomes CANCELLED and quantity is released once.
- **US011-AC02:** Given an already cancelled Booking, when I repeat cancellation, then the current state is returned without releasing again.
- **US011-AC03:** Given a started Slot or COMPLETED Booking, when I request cancellation, then the transition is rejected.
- **US011-AC04:** Given another Traveler's Booking, when I request its details, then access is denied.

## Business Context and Requirements

Requirements: FR13–FR15.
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

Every US011-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. No implementation or passing test result is claimed.
