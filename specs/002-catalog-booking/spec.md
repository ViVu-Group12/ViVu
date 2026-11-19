# Feature Specification: Provider Catalog and Capacity-safe Booking

Feature: `002-catalog-booking`
Delivery: Sprint 2, Weeks 12–13
Status: Draft, pending approval of relevant Open Points
Traceability: FR07–FR15; WBS 2.3–2.6

## Scope

Provider-owned Services/Slots, published catalog, simulated checkout, Booking lifecycle and concurrency protection.

Out of scope: Real payment/refunds, pending payment holds, Provider cancellation/rescheduling of existing Bookings, hotel/flight supplier integrations.

## User Stories and Acceptance Scenarios

### US01 — Publish my travel services (Priority: P1)

As a Provider, I want to manage my Services and available Slots, so that Travelers can reserve the activities I offer.

**Independent verification:** Create draft/Slot, publish, archive and try a foreign Provider edit.

**Requirement mapping:** FR07–FR08.
**Interface:** /provider/services and /provider/slots/{slotId}.

- **US01-AC01:** Given a Provider account, when I create a Service and future Slot with positive capacity, then both are saved under my ownership.
- **US01-AC02:** Given a Service owned by another Provider, when I attempt an edit, then the server rejects the request.
- **US01-AC03:** Given a Slot with reserved places, when I reduce capacity below reserved or change its times, then the server rejects the unsafe change.
- **US01-AC04:** Given an existing Service, when I archive it, then new reservations stop while existing Bookings remain.

### US02 — Discover published services (Priority: P1)

As a Traveler or visitor, I want to search, filter and compare available Services, so that I can choose an activity that fits my destination and budget.

**Independent verification:** Search seeded published/draft Services with filters and sorting.

**Requirement mapping:** FR09.
**Interface:** GET /services; GET /services/{serviceId}.

- **US02-AC01:** Given published and draft Services, when I browse the public catalog, then only published Services appear.
- **US02-AC02:** Given destination and price filters, when I apply the filters, then all returned Services match and pagination totals are consistent.
- **US02-AC03:** Given a Service without reviews, when I inspect its rating, then an unrated state appears rather than a fabricated score.

### US03 — Reserve places reliably (Priority: P1)

As a Traveler, I want to book an open future Slot using simulated checkout, so that my selected places are reserved exactly once.

**Independent verification:** Two distinct requests contend for one last place; retry a successful request key.

**Requirement mapping:** FR10–FR12, FR15.
**Interface:** POST /bookings with Idempotency-Key.

- **US03-AC01:** Given sufficient remaining places, when simulated checkout succeeds, then CONFIRMED Booking and capacity allocation commit together.
- **US03-AC02:** Given a failed simulated checkout, when I submit the reservation, then no Booking or capacity hold is created.
- **US03-AC03:** Given exactly one remaining place, when two Travelers submit concurrent requests for one place, then exactly one request succeeds.
- **US03-AC04:** Given a prior successful key/payload, when I retry after a lost response, then the same Booking is returned without another allocation.
- **US03-AC05:** Given a used key, when I submit a different payload with it, then a conflict is returned.
- **US03-AC06:** Given a changed Service price after booking, when I view my Booking, then its saved unit price and total remain unchanged.

### US04 — Track and cancel my Booking (Priority: P1)

As a booking Traveler, I want to view my reservations and cancel before a Slot starts, so that I can manage my own travel commitments.

**Independent verification:** Read from a foreign user, cancel before/at start and repeat cancel.

**Requirement mapping:** FR13–FR15.
**Interface:** GET /bookings; GET /bookings/{bookingId}; POST /bookings/{bookingId}/cancel.

- **US04-AC01:** Given my CONFIRMED Booking before start, when I cancel, then it becomes CANCELLED and quantity is released once.
- **US04-AC02:** Given an already cancelled Booking, when I repeat cancellation, then the current state is returned without releasing again.
- **US04-AC03:** Given a started Slot or COMPLETED Booking, when I request cancellation, then the transition is rejected.
- **US04-AC04:** Given another Traveler's Booking, when I request its details, then access is denied.

### US05 — Complete fulfilled bookings (Priority: P1)

As the Service's Provider, I want to mark confirmed bookings complete after the Slot ends, so that fulfillment is recorded and eligible reviews become available.

**Independent verification:** Complete at end; reject early, cancelled and foreign-provider attempts.

**Requirement mapping:** FR13–FR14.
**Interface:** GET /provider/bookings; POST /provider/bookings/{bookingId}/complete.

- **US05-AC01:** Given my CONFIRMED Booking at or after Slot end, when I mark it completed, then status becomes COMPLETED and historical allocation remains.
- **US05-AC02:** Given a future or cancelled Booking, when I attempt completion, then the transition is rejected.
- **US05-AC03:** Given another Provider's Booking, when I attempt completion, then the server rejects access.

## Functional Requirements

- FR07 Service CRUD: Provider manages own title, description, destination, type, nonnegative price and DRAFT/PUBLISHED/ARCHIVED status.
- FR08 Availability: Provider manages future slots and positive integer capacity. Capacity cannot fall below reserved. Slots with Bookings cannot be deleted or rescheduled; they may close to new reservations.
- FR09 Discovery: list only PUBLISHED services, with keyword/destination/price filters, price/rating sorting and pagination. No-review services show an explicit unrated state.
- FR10 Booking eligibility: require Traveler login, positive integer quantity, published Service, future open Slot and sufficient remaining places.
- FR11 Simulated checkout: success creates CONFIRMED and allocates places in one transaction; failure creates no Booking and holds no places.
- FR12 Price snapshot: preserve unit price, quantity, total and slot times. Later Service price changes do not alter existing Bookings.
- FR13 Booking scope: Traveler sees own Bookings; Provider sees only Bookings associated with own Services.
- FR14 Transitions: Traveler cancels CONFIRMED before slot start and releases places once; Provider completes CONFIRMED from slot end. CANCELLED/COMPLETED are terminal.
- FR15 Retry and concurrency: never overbook. Same idempotency key/payload returns the prior result; changed payload conflicts. Duplicate cancellation cannot release twice.

## Business Rules and Open Decisions

BR09–BR18, BR27–BR29; OP03–OP05, OP09. See [business rules](../../docs/business/business-rules.md) and
[open points](../../docs/business/open-points.md). Policies not established in the
source remain proposals. Approval must identify the actual decision owner/date.

## Data Entities

Service, AvailabilitySlot, Booking and IdempotencyRecord.

See [data model](data-model.md) and [API contract](contracts/openapi.json).

## Edge Cases

- Create draft/Slot, publish, archive and try a foreign Provider edit.
- Search seeded published/draft Services with filters and sorting.
- Two distinct requests contend for one last place; retry a successful request key.
- Read from a foreign user, cancel before/at start and repeat cancel.
- Complete at end; reject early, cancelled and foreign-provider attempts.

## Success Criteria

- Every story's acceptance scenarios above are verified on an identified build.
- Applicable integration cases T06–T11; AC06–AC09 have recorded actual outcomes.
- NFR01–NFR06 apply as relevant; correctness and permission failures block release.
- Tests remain Not Run until evidence exists. No implementation is claimed here.

## Dependencies

Feature 001 provides authentication and user roles. Does not require a Trip link.
