# Feature Specification: Trip Collaboration and Shared Expenses

Feature: `003-collaboration-expenses`
Delivery: Sprint 3, Weeks 14–15
Status: Draft, pending approval of relevant Open Points
Traceability: FR16–FR22; WBS 3.1–3.3

## Scope

Email-bound invitations, Owner/Editor/Viewer access, budgets, equal selected-member expense splitting and member balances.

Out of scope: SMTP delivery, real-time coediting, ownership transfer, unequal/percentage splitting, multiple currencies and debt settlement.

## User Stories and Acceptance Scenarios

### US01 — Invite Travelers to my Trip (Priority: P1)

As a Trip Owner, I want to invite people by email with Editor or Viewer permissions, so that I can plan with selected companions.

**Independent verification:** Accept matching token/email and reject expired, revoked, reused and wrong-email invitations.

**Requirement mapping:** FR16–FR17.
**Interface:** Invitation creation/revocation and POST /invitations/accept.

- **US01-AC01:** Given Owner permission, when I create an invitation, then an email-bound single-use Editor/Viewer link is returned with seven-day expiry.
- **US01-AC02:** Given a valid invitation and matching signed-in Traveler, when I accept, then one membership is created or reactivated and the token is consumed.
- **US01-AC03:** Given wrong email, expired/revoked/used token, when I attempt acceptance, then the server rejects it.
- **US01-AC04:** Given an existing active member, when I accept a repeated invitation, then membership is not duplicated.

### US02 — Enforce member permissions (Priority: P1)

As a Trip Owner, I want to manage Editor and Viewer permissions, so that each companion can perform only authorized actions.

**Independent verification:** Editor saves Activity; Viewer writes fail; removed member's next request fails.

**Requirement mapping:** FR18.
**Interface:** PATCH/DELETE /trips/{tripId}/members/{memberId}.

- **US02-AC01:** Given Editor membership, when I edit an Activity, then the server permits a valid itinerary update.
- **US02-AC02:** Given Viewer membership, when I send a direct API write request, then the server denies it.
- **US02-AC03:** Given a member I have deactivated, when they send another private Trip request, then access is denied.
- **US02-AC04:** Given the sole active Owner, when I try to demote or remove that Owner, then the server rejects the change.
- **US02-AC05:** Given a member with financial references, when I remove them, then they become inactive and historical shares remain.

### US03 — Record budget and shared expenses (Priority: P1)

As a Trip Owner, I want to record who paid and which members share an expense, so that the group can understand actual spending and obligations.

**Independent verification:** Save amount/payer/participants, invalid sets, over-budget and Viewer writes.

**Requirement mapping:** FR19, FR22.
**Interface:** Budget and Expense writes.

- **US03-AC01:** Given valid active payer and nonempty active participant set, when I record a positive integer-VND expense, then Expense and all shares commit together.
- **US03-AC02:** Given a cross-Trip member or empty participant set, when I record an expense, then the server rejects it.
- **US03-AC03:** Given spending above budget, when I record a valid expense, then it is saved and over-budget status is shown.
- **US03-AC04:** Given Viewer or Editor membership, when I attempt a financial write, then the server denies the write.

### US04 — See accurate shares and balances (Priority: P1)

As an active Trip member, I want to see exact expense shares and balances, so that I know what I paid and what I owe or should receive.

**Independent verification:** Allocate 100000/3 and 2/3; edit/delete Expense and deactivate a historical participant.

**Requirement mapping:** FR20–FR22.
**Interface:** GET /trips/{tripId}/expenses; GET /trips/{tripId}/balances.

- **US04-AC01:** Given 100000 VND split across three ascending member IDs, when shares are allocated, then they are 33334, 33333 and 33333.
- **US04-AC02:** Given 2 VND shared among three ordered members, when shares are allocated, then they are 1, 1 and 0.
- **US04-AC03:** Given all Trip expenses, when I view balances, then paid minus allocated is shown and group balances sum to zero.
- **US04-AC04:** Given a membership change after Expense creation, when I view history, then stored historical shares have not been recalculated.
- **US04-AC05:** Given an Expense edit or deletion, when the Owner saves it, then shares and totals update atomically.

## Functional Requirements

- FR16 Invitations: Owner creates a single-use token tied to normalized email and Editor/Viewer role, expiring after seven days; Owner may revoke it.
- FR17 Acceptance: only a signed-in Traveler with the matching email accepts an active invitation; no duplicate TripMember is created.
- FR18 Membership enforcement: check active membership and trip role on every request; deactivation takes effect on subsequent requests. Preserve members referenced by financial history.
- FR19 Expense input: Owner sets nonnegative budget and records positive integer-VND expenses with one active payer and a nonempty set of active participants from the Trip.
- FR20 Equal allocation: use floor(amount/n), then distribute the remaining dong by ascending member ID. Persist each share when the Expense is saved.
- FR21 Totals: total spending equals stored Expenses; budget remaining may be negative. Balance = total paid minus total allocated; group balances sum to zero including historical inactive members.
- FR22 Expense changes: Owner edits/deletes Expense and its shares atomically. Membership changes do not recalculate historical shares. Booking does not automatically create an Expense.

## Business Rules and Open Decisions

BR19–BR24, BR28–BR30; OP06–OP07, OP10. See [business rules](../../docs/business/business-rules.md) and
[open points](../../docs/business/open-points.md). Policies not established in the
source remain proposals. Approval must identify the actual decision owner/date.

## Data Entities

Invitation, TripMember, Expense and ExpenseShare; Trip.budget.

See [data model](data-model.md) and [API contract](contracts/openapi.json).

## Edge Cases

- Accept matching token/email and reject expired, revoked, reused and wrong-email invitations.
- Editor saves Activity; Viewer writes fail; removed member's next request fails.
- Save amount/payer/participants, invalid sets, over-budget and Viewer writes.
- Allocate 100000/3 and 2/3; edit/delete Expense and deactivate a historical participant.

## Success Criteria

- Every story's acceptance scenarios above are verified on an identified build.
- Applicable integration cases T12–T15; AC10–AC11 have recorded actual outcomes.
- NFR01–NFR06 apply as relevant; correctness and permission failures block release.
- Tests remain Not Run until evidence exists. No implementation is claimed here.

## Dependencies

Feature 001 Trip/membership model. Booking integration is independent; no automatic Expense is created.
