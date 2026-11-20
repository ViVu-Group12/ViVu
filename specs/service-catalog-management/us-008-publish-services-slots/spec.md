# US008 Publish my travel services

Feature: [Service Catalog Management](../README.md)
Story ID: US008
Status: WITHDRAWN — Removed Provider/internal booking scope; historical only, do not implement.
Delivery: not scheduled for active implementation

## User Story and Acceptance Scenarios

### US008 — Publish my travel services (Priority: P1)

As a Provider, I want to manage my Services and available Slots, so that Travelers can reserve the activities I offer.

**Independent verification:** Create draft/Slot, publish, archive and try a foreign Provider edit.

**Requirement mapping:** FR07–FR08.
**Interface:** /provider/services and /provider/slots/{slotId}.

- **US008-AC01:** Given a Provider account, when I create a Service and future Slot with positive capacity, then both are saved under my ownership.
- **US008-AC02:** Given a Service owned by another Provider, when I attempt an edit, then the server rejects the request.
- **US008-AC03:** Given a Slot with reserved places, when I reduce capacity below reserved or change its times, then the server rejects the unsafe change.
- **US008-AC04:** Given an existing Service, when I archive it, then new reservations stop while existing Bookings remain.

## Business Context and Requirements

Requirements: FR07–FR08.
Read the feature [scope and shared rules](../README.md), [business rules](../../../docs/business/business-rules.md)
and [open decisions](../../../docs/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

- [user-management](../../user-management/README.md)

## Success Criteria

Every US008-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. No implementation or passing test result is claimed.
