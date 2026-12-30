# US004 Update or delete my Trip safely

Feature: [Trip and Itinerary Management](../README.md)
Story ID: US004
Status: Partial; US004-AC08 verified (see [tasks.md](tasks.md)), US004-AC01–US004-AC07 formal acceptance evidence pending
Delivery: Sprint 1, Weeks 10–11

## User Story and Acceptance Scenarios

### US004 — Update or delete my Trip safely (Priority: P1)

As a Trip Owner, I want to edit dates or delete my Trip with explicit confirmation, so that my planning data changes predictably.

**Independent verification:** Shorten Trip around an existing Activity, submit stale version and delete a Trip while another Trip exists.

**Requirement mapping:** FR03, FR06.
**Interface:** PATCH/DELETE /trips/{tripId}.

- **US004-AC01:** Given activities outside a proposed shorter date range, when I update Trip dates, then the server asks me to move or remove those activities first.
- **US004-AC02:** Given a stale Trip version, when I submit an update, then a version conflict is returned instead of overwriting.
- **US004-AC03:** Given an explicit deletion confirmation, when I delete my Trip, then only the selected Trip and its dependent planning records are removed while unrelated Trips remain.

- **US004-AC04:** Given an Owner and a current version with no activities outside the proposed dates, when the Owner updates the Trip, then the new dates and matching TripDays persist atomically without changing retained activities.
- **US004-AC05:** Given Editor, Viewer or nonmember access, when that caller updates Trip dates or deletes the Trip directly through the API, then the operation is denied and stored data is unchanged.
- **US004-AC06:** Given the delete confirmation dialog, when I cancel it, then no delete request is sent and the Trip remains available.
- **US004-AC07:** Given a date range whose start is after its end, when I update a Trip, then validation rejects it without changing dates, days or activities.

- **US004-AC08:** Given an outdated Trip card, when the Owner starts editing, then the form reads the current Trip and saves against its version. A later conflict preserves the draft and requires review and another explicit save.

## Business Context and Requirements

Requirements: FR03, FR06.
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

Every US004-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. Only US004-AC08 verification is recorded in
[tasks.md](tasks.md); US004-AC01–US004-AC07 remain pending formal acceptance
evidence and no deployment is claimed.
