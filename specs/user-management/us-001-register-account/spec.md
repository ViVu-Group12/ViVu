# US001 Register an account

Feature: [User Management](../README.md)
Story ID: US001
Status: Draft, implementation and acceptance tests not run
Delivery: Sprint 1, Weeks 10–11

## User Story and Acceptance Scenarios

### US001 — Register an account (Priority: P1)

As a prospective Traveler, I want to register with my name, email and password, so that I can access my private travel workspace.

**Independent verification:** Register a unique email, then attempt its case/space variant and forbidden Admin/Provider role requests.

**Requirement mapping:** FR01.
**Interface:** POST /auth/register.

- **US001-AC01:** Given an unused valid email and the Traveler registration flow, when I submit valid registration details, then one account is stored with normalized email and a password hash.
- **US001-AC02:** Given an existing normalized email, when I register using different case or surrounding spaces, then registration is rejected without creating a second account.
- **US001-AC03:** Given a public registration request, when I request the Admin role, then the server rejects the role.

- **US001-AC04:** Given a public registration request, when I submit the removed Provider role, then the server rejects it and cannot create a Provider account.

- **US001-AC05:** Given a missing name, malformed email or password failing the configured validation policy, when registration is submitted, then validation identifies the invalid fields and neither an account nor a session is created.
- **US001-AC06:** Given two concurrent registrations for the same normalized email, when both reach persistence, then exactly one account is created and the other request returns a duplicate-email conflict.

## Business Context and Requirements

Requirements: FR01, revised by the 21 November scope amendment. Public registration assigns Traveler server-side; Admin accounts are not created through this route.
Read the feature [scope and shared rules](../README.md), [business rules](../../../docs/business/business-rules.md)
and [open decisions](../../../docs/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

No other feature is required.

## Success Criteria

Every US001-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. No implementation or passing test result is claimed.
