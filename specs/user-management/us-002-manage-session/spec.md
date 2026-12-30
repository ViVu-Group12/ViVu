# US002 Sign in and manage my session

Feature: [User Management](../README.md)
Story ID: US002
Status: Implemented; local acceptance passed; live provider verification Pending
Delivery: Sprint 1, Weeks 10–11

## User Story and Acceptance Scenarios

### US002 — Sign in and manage my session (Priority: P1)

As a registered user, I want to sign in, update my display name and sign out, so that I can use protected features while keeping my account secure.

**Independent verification:** Log in, call /me, update name, log out and retry the old session.

**Requirement mapping:** FR02.
**Interface:** POST /auth/login; POST /auth/logout; GET/PATCH /me; GET /auth/options; POST /auth/google/start; GET /auth/google/callback.

- **US002-AC01:** Given valid credentials, when I sign in, then a server-side session is established and my profile is returned.
- **US002-AC02:** Given invalid credentials, when I attempt to sign in, then a generic error is returned and no session is created.
- **US002-AC03:** Given a session that has been signed out, when I call a protected endpoint, then access is rejected with 401.
- **US002-AC04:** Given an authenticated user, when I try to change my role through profile update, then the change is rejected.

- **US002-AC05:** Given a missing or invalid session, when I read or update my profile, then the API returns 401 and no profile data is disclosed or changed.
- **US002-AC06:** Given a valid session and a valid new display name, when I update my profile and reload it, then the new name is returned while my email, password hash and role are unchanged.
- **US002-AC07:** Given an existing and a nonexistent email with incorrect credentials, when login fails for either, then both receive the same public error shape and no authenticated session.

- **US002-AC08:** Given correct credentials for an unverified account, when password login is attempted, then verification is required and no session is created.
- **US002-AC09:** Given valid browser-bound Google authorization, when the provider signature, issuer, audience, expiry, nonce and verified email are validated, then a session is created for the stable subject while invalid binding, state or replay is rejected.
- **US002-AC10:** Given an existing password account using a Google-returned email, when an unlinked Google subject attempts login, then no automatic linking, verification or session takeover occurs.

- **US002-AC11:** Given a signed-in user viewing their profile, when they choose a language, then the shared interface language changes and persists in this browser when storage is available. The currency remains VND and the profile offers only supported settings.

## Business Context and Requirements

Requirements: FR02.
Read the feature [scope and shared rules](../README.md), [business rules](../../_shared/business/business-rules.md)
and [open decisions](../../_shared/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

No other feature is required.

## Success Criteria

Every US002-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. Actual local results and provider boundaries are recorded
in [fresh acceptance evidence](../acceptance-evidence.md).
