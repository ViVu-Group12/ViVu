# US003 Create and view a private Trip

Feature: [Trip and Itinerary Management](../README.md)
Story ID: US003
Status: Draft, implementation and acceptance tests not run
Delivery: Sprint 1, Weeks 10–11

## User Story and Acceptance Scenarios

### US003 — Create and view a private Trip (Priority: P1)

As a Traveler, I want to create a Trip with dates, destination and timezone, so that I can organize a persistent travel plan.

**Independent verification:** Create Trip, refresh and query from a different account.

**Requirement mapping:** FR03.
**Interface:** GET/POST /trips; GET /trips/{tripId}.

- **US003-AC01:** Given a valid date range, when I create a Trip, then the Trip, its days and my Owner membership are saved atomically.
- **US003-AC02:** Given a saved Trip, when I reload the page or API restarts, then my saved Trip is still available.
- **US003-AC03:** Given a Traveler outside the Trip, when I request its private details, then the server hides the resource.
- **US003-AC04:** Given a start date after the end date, when I create a Trip, then validation rejects the request.

- **US003-AC05:** Given an authenticated Traveler and a start date equal to the end date, when I create a Trip, then exactly one TripDay and one active Owner membership are stored with that Trip.
- **US003-AC06:** Given no valid session, when I create or list Trips, then the API returns 401 and no Trip is created or disclosed.
- **US003-AC07:** Given my Trip and another Traveler's private Trip, when I list my Trips, then only Trips accessible through my active membership are returned.

## Business Context and Requirements

Requirements: FR03.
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

Every US003-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. No implementation or passing test result is claimed.
