# Feature Specification: Verified Service Reviews

Feature: `004-verified-reviews`
Delivery: Sprint 3, Weeks 14–15
Status: Draft, pending approval of relevant Open Points
Traceability: FR23–FR24; WBS 3.4

## Scope

One verified Review per completed personal Booking and public Service rating/count.

Out of scope: Review editing/deletion, content moderation, Provider replies, independent destination reviews and optional dashboards.

## User Stories and Acceptance Scenarios

### US01 — Review my completed Booking (Priority: P1)

As a Traveler who completed a booked service, I want to submit a rating and review for my Booking, so that I can share a verified travel experience.

**Independent verification:** Submit one valid Review; reject foreign/noncompleted Booking and concurrent duplicates.

**Requirement mapping:** FR23.
**Interface:** POST /bookings/{bookingId}/review.

- **US01-AC01:** Given my COMPLETED Booking without a Review, when I submit an integer rating 1–5 and content up to 2000 characters, then one verified Review is created.
- **US01-AC02:** Given a foreign, CONFIRMED or CANCELLED Booking, when I submit a Review, then the server rejects it.
- **US01-AC03:** Given two concurrent submissions for one eligible Booking, when both reach the API, then exactly one Review record is created.
- **US01-AC04:** Given rating 0 or 6 or content above the limit, when I submit, then validation rejects the request.
- **US01-AC05:** Given another completed Booking for the same Service, when I submit its first Review, then it may be reviewed independently.

### US02 — See verified service ratings (Priority: P1)

As a visitor comparing Services, I want to see the average rating and number of valid Reviews, so that I can evaluate feedback with its sample size.

**Independent verification:** Read Service with no Reviews then with ratings 4 and 5.

**Requirement mapping:** FR24.
**Interface:** GET /services/{serviceId}/reviews and catalog rating fields.

- **US02-AC01:** Given a published Service without Reviews, when I open its detail, then an unrated state and zero Review count are shown.
- **US02-AC02:** Given a published Service with ratings 4 and 5, when I view its rating, then the mean is 4.5 with count 2.
- **US02-AC03:** Given an unpublished Service, when I access public Review routes, then its private content is hidden.

## Functional Requirements

- FR23 Verified review: only the owner of a COMPLETED Booking creates one Review for that Booking; rating is integer 1–5 and content is at most 2,000 characters.
- FR24 Rating display: aggregate valid Review ratings and counts; no edit/delete/moderation workflow in proposed MVP.

## Business Rules and Open Decisions

BR25–BR26; OP08. See [business rules](../../docs/business/business-rules.md) and
[open points](../../docs/business/open-points.md). Policies not established in the
source remain proposals. Approval must identify the actual decision owner/date.

## Data Entities

Review and read-only joins to Booking, AvailabilitySlot and Service.

See [data model](data-model.md) and [API contract](contracts/openapi.json).

## Edge Cases

- Submit one valid Review; reject foreign/noncompleted Booking and concurrent duplicates.
- Read Service with no Reviews then with ratings 4 and 5.

## Success Criteria

- Every story's acceptance scenarios above are verified on an identified build.
- Applicable integration cases T16; AC12 have recorded actual outcomes.
- NFR01–NFR06 apply as relevant; correctness and permission failures block release.
- Tests remain Not Run until evidence exists. No implementation is claimed here.

## Dependencies

Feature 002 Booking lifecycle, including Provider completion.
