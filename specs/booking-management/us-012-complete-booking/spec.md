# US012 Complete fulfilled bookings

Feature: [Booking Management](../README.md)
Story ID: US012
Status: WITHDRAWN — Removed Provider/internal booking scope; historical only, do not implement.
Delivery: not scheduled for active implementation

## User Story and Acceptance Scenarios

### US012 — Complete fulfilled bookings (Priority: P1)

As the Service's Provider, I want to mark confirmed bookings complete after the Slot ends, so that fulfillment is recorded and eligible reviews become available.

**Independent verification:** Complete at end; reject early, cancelled and foreign-provider attempts.

**Requirement mapping:** FR13–FR14.
**Interface:** GET /provider/bookings; POST /provider/bookings/{bookingId}/complete.

- **US012-AC01:** Given my CONFIRMED Booking at or after Slot end, when I mark it completed, then status becomes COMPLETED and historical allocation remains.
- **US012-AC02:** Given a future or cancelled Booking, when I attempt completion, then the transition is rejected.
- **US012-AC03:** Given another Provider's Booking, when I attempt completion, then the server rejects access.

## Business Context and Requirements

Requirements: FR13–FR14.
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

Every US012-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. No implementation or passing test result is claimed.
