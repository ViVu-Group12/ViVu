# US013 Invite Travelers to my Trip

Feature: [Collaborative Planning](../README.md)
Story ID: US013
Status: Implemented and locally verified on PostgreSQL 16 (see acceptance evidence)
Delivery: Sprint 3, Weeks 14–15

## User Story and Acceptance Scenarios

### US013 — Invite Travelers to my Trip (Priority: P1)

As a Trip Owner, I want to invite people by email with Editor or Viewer permissions, so that I can plan with selected companions.

**Independent verification:** Accept a code with a matching verified email and reject expired, revoked, reused and wrong-email invitations.

**Requirement mapping:** FR16–FR17.
**Interface:** GET/POST/DELETE /trips/{tripId}/invitations and POST /invitations/accept.

- **US013-AC01:** Given Owner permission, when I create an invitation, then an email-bound, single-use Editor/Viewer code is returned with seven-day expiry. Each random code has six characters, including at least one uppercase letter and one digit.
- **US013-AC02:** Given a valid invitation and matching signed-in Traveler, when I accept, then one membership is created or reactivated and the code is consumed. Letters are case-insensitive on entry.
- **US013-AC03:** Given wrong email, an invalid, expired, revoked or used code, when I attempt acceptance, then the server rejects it. Throttle repeated guesses per signed-in account.
- **US013-AC04:** Given an existing active member, when I accept a repeated invitation, then membership is not duplicated.

- **US013-AC05:** Given a new or existing Trip, when the Owner opens the Trip form, then it explains how to create a code on the saved Trip’s Group & Expenses page (`#group/<tripId>`) via `Manage Group` on the Trip card or `Manage Group & Expenses` when editing without collecting an invitation or sending a request from the form.

## Business Context and Requirements

Requirements: FR16–FR17.
Read the feature [scope and shared rules](../README.md), [business rules](../../_shared/business/business-rules.md)
and [open decisions](../../_shared/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

- [user-management](../../user-management/README.md)
- [trip-itinerary-management](../../trip-itinerary-management/README.md)

## Success Criteria

Every US013-AC scenario is verified on an identified build with actual outcomes
recorded in [acceptance evidence](../acceptance-evidence.md). NFR01–NFR06 and
relevant global test cases apply. Documentation checks are not application
acceptance evidence.
