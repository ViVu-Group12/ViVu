# US001 Register an account

Feature: [User Management](../README.md)
Story ID: US001
Status: Implemented; local acceptance passed; live provider verification Pending
Delivery: Sprint 1, Weeks 10–11

## User Story and Acceptance Scenarios

### US001 — Register an account (Priority: P1)

As a prospective Traveler, I want to verify my email before choosing my name and password, so that I can access my private travel workspace.

**Independent verification:** Register a unique email, then attempt its case/space variant and forbidden Admin/Provider role requests.

**Requirement mapping:** FR01.
**Interface:** POST /auth/registration/start; POST /auth/register; POST /auth/verify-email; POST /auth/verification/resend.

- **US001-AC01:** Given an unused verified email and valid browser signup proof, when I submit valid registration details, then the proof is consumed atomically with one verified Traveler stored using normalized email and a password hash.
- **US001-AC02:** Given an existing normalized email, when signup starts with different case or surrounding spaces, then signup returns409 EMAIL_EXISTS with an email field error, sends no code and stays on email entry with a sign-in option; existing credentials are unchanged.
- **US001-AC03:** Given a public registration request, when I request the Admin role, then the server rejects the role.

- **US001-AC04:** Given a public registration request, when I submit the removed Provider role, then the server rejects it and cannot create a Provider account.

- **US001-AC05:** Given a missing name, malformed email or password failing the configured validation policy, when registration is submitted, then validation identifies the invalid fields and neither an account nor a session is created. Before real verification delivery, nonexistent/no-mail domains are rejected with an email warning; temporary DNS failures ask for retry. Neither reserves or sends a code, and domain success does not prove mailbox existence.
- **US001-AC06:** Given two valid signup proofs for the same normalized email, when concurrent registrations reach persistence, then exactly one account is created and the other returns a duplicate-email conflict; concurrent reuse of one proof succeeds once and rejects replay.

- **US001-AC07:** Given an unused valid email, when signup starts, then only email challenge/delivery state is stored and no User, password or session is created; valid code verification issues a ten-minute single-use HttpOnly signup proof before name/password entry. During code entry, the requested email is read-only, the code field starts empty without placeholder digits, and Change email returns to editable email entry.
- **US001-AC08:** Given an incorrect, expired, exhausted, undelivered or consumed code, when verification is attempted, then it is rejected and concurrent correct consumption succeeds exactly once.
- **US001-AC09:** Given email-keyed signup state, when resends compete, then optimistic version checks enforce cooldown and rolling-hour limits while replacements invalidate old codes.
- **US001-AC10:** Given delivery fails or completes after a replacement, when delivery is finalized, then only the matching challenge can change, no User/password is created and allowed resend can recover.

## Business Context and Requirements

Requirements: FR01, revised by the 21 November scope amendment. Public registration assigns Traveler server-side; Admin accounts are not created through this route.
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

Every US001-AC scenario is verified on an identified build with actual outcomes.
NFR01–NFR06 and relevant global test cases apply. Documentation checks are not
application acceptance evidence. Actual local results and provider boundaries are recorded
in [fresh acceptance evidence](../acceptance-evidence.md).
