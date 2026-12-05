# US006 Understand and confirm overlapping activities

Feature: [Trip and Itinerary Management](../README.md)
Story ID: US006
Status: Local implementation and final review acceptance passed. See [evidence](../acceptance-evidence.md). PostgreSQL 16.16 local acceptance passed; remote CI not yet verified.
Delivery: Sprint 1, Weeks 10â€“11

## User Story and Acceptance Scenarios

### US006 â€” Understand and confirm overlapping activities (Priority: P1)

As a Trip planner, I want to see overlapping activity times before saving, so that I can make an informed scheduling choice.

**Independent verification:** Compare 09:00â€“10:00 against 09:30â€“10:30 and adjacent 10:00â€“11:00.

**Requirement mapping:** FR05.
**Interface:** Activity writes with expectedVersion and confirmOverlap.

- **US006-AC01:** Given an existing 09:00â€“10:00 Activity, when I add 09:30â€“10:30 without confirmation, then the server returns an overlap warning and does not save yet.
- **US006-AC02:** Given an overlap warning, when I explicitly confirm and resubmit, then the server rechecks rights/version/times and saves the Activity.
- **US006-AC03:** Given an existing 09:00â€“10:00 Activity, when I add 10:00â€“11:00, then no overlap warning is returned.

- **US006-AC04:** Given an existing 09:00â€“10:00 Activity, when I propose 08:30â€“10:30, then the containing interval is reported as an overlap and no write occurs before confirmation.
- **US006-AC05:** Given an overlap warning that I dismiss, when I return to the itinerary, then no proposed change has been persisted.
- **US006-AC06:** Given an overlap warning followed by another committed day change, when I confirm the stale proposal, then version validation rejects it and requires a fresh review.
- **US006-AC07:** Given an unchanged Activity edited in place, when overlap detection runs, then the Activity is excluded from comparison with itself.

## Business Context and Requirements

Requirements: FR05.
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

Every US006-AC scenario is verified on an identified build with actual outcomes.
NFR01â€“NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. Local results are recorded in [acceptance evidence](../acceptance-evidence.md); no deployment or remote CI result is claimed.
