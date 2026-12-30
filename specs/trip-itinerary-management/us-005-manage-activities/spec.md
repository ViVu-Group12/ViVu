# US005 Manage daily activities

Feature: [Trip and Itinerary Management](../README.md)
Story ID: US005
Status: Local implementation and final review acceptance passed. See [evidence](../acceptance-evidence.md). PostgreSQL 16.16 local acceptance passed; CI passed for `c80dd9c` (AC01–AC08) and `be3c6b7` (AC09; mobile follow-up verified locally).
Delivery: Sprint 1, Weeks 10–11

## User Story and Acceptance Scenarios

### US005 — Manage daily activities (Priority: P1)

As a Trip Owner or Editor, I want to add, edit and remove activities for each day, so that I can maintain a clear daily itinerary.

**Independent verification:** Save valid Activity then attempt a foreign TripDay, inverted time and Viewer request.

**Requirement mapping:** FR04.
**Interface:** POST /trips/{tripId}/days/{dayId}/activities; PATCH/DELETE /trips/{tripId}/activities/{activityId}.

- **US005-AC01:** Given an authorized TripDay, when I save an Activity ending after it starts within that day, then the Activity is persisted.
- **US005-AC02:** Given a TripDay from another Trip, when I submit an Activity to the current Trip, then the request is rejected.
- **US005-AC03:** Given Viewer permission or inactive membership, when I call an Activity write endpoint, then the server rejects the write.

- **US005-AC04:** Given an Activity starting at 10:00, when I set its end to 10:00 or 09:59, then validation rejects the write without changing the saved Activity.
- **US005-AC05:** Given an authorized Activity with a current version, when I edit its title and time to valid values, then reloading returns those values and other activities are unchanged.
- **US005-AC06:** Given an authorized Activity with a current version, when I delete it, then it disappears after reload while its TripDay and other activities remain.
- **US005-AC07:** Given an Activity belonging to another Trip, when I update or delete it through the current Trip URL, then the server denies the request and both Trips remain unchanged.
- **US005-AC08:** Given two edits based on the same Activity/day version, when one commits first, then the second receives a version conflict and cannot overwrite the committed result.

- **US005-AC09:** Given a laptop-height itinerary with multiple activities, when I scroll through a day, then road distances, ordering controls and activities scroll together while the day selector, view tabs and action bar stay reachable.

## Business Context and Requirements

Requirements: FR04.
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

Every US005-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. Local and CI results (`c80dd9c`, `be3c6b7`) are recorded in [acceptance evidence](../acceptance-evidence.md); no deployment is claimed.

## Curated map places (#58)

Explore and Itinerary share the same authenticated search and place detail. Show verified curated matches first, with one marker per identity, and retain matching local results when live lookup is unavailable. Display price evidence and source with the selected place. Selecting a marker never saves an activity. Adding a place still requires an explicit draft and save.

## Restaurant menu warnings

Both map views show the same ingredient warnings and unknown cross-contact status when a traveler opens a curated restaurant. These annotations do not change Activity writes.
