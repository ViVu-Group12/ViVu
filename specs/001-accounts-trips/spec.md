# Feature Specification: Accounts and Trip Planning

Feature: `001-accounts-trips`
Delivery: Sprint 1, Weeks 10–11
Status: Draft, pending approval of relevant Open Points
Traceability: FR01–FR06; WBS 1.6–1.8

## Scope

Registration, server sessions, private trip CRUD and daily activity planning. Collaboration roles are modeled now and enabled in feature 003.

Out of scope: Password recovery, social login, overnight activities, public trips and ownership transfer.

## User Stories and Acceptance Scenarios

### US01 — Register an account (Priority: P1)

As a prospective Traveler or Provider, I want to register with my name, email and password, so that I can access the platform using the correct role.

**Independent verification:** Register a unique email, then attempt its case/space variant and an Admin role.

**Requirement mapping:** FR01.
**Interface:** POST /auth/register.

- **US01-AC01:** Given an unused valid email and a permitted role, when I submit valid registration details, then one account is stored with normalized email and a password hash.
- **US01-AC02:** Given an existing normalized email, when I register using different case or surrounding spaces, then registration is rejected without creating a second account.
- **US01-AC03:** Given a public registration request, when I request the Admin role, then the server rejects the role.

### US02 — Sign in and manage my session (Priority: P1)

As a registered user, I want to sign in, update my display name and sign out, so that I can use protected features while keeping my account secure.

**Independent verification:** Log in, call /me, update name, log out and retry the old session.

**Requirement mapping:** FR02.
**Interface:** POST /auth/login; POST /auth/logout; GET/PATCH /me.

- **US02-AC01:** Given valid credentials, when I sign in, then a server-side session is established and my profile is returned.
- **US02-AC02:** Given invalid credentials, when I attempt to sign in, then a generic error is returned and no session is created.
- **US02-AC03:** Given a session that has been signed out, when I call a protected endpoint, then access is rejected with 401.
- **US02-AC04:** Given an authenticated user, when I try to change my role through profile update, then the change is rejected.

### US03 — Create and view a private Trip (Priority: P1)

As a Traveler, I want to create a Trip with dates, destination and timezone, so that I can organize a persistent travel plan.

**Independent verification:** Create Trip, refresh and query from a different account.

**Requirement mapping:** FR03.
**Interface:** GET/POST /trips; GET /trips/{tripId}.

- **US03-AC01:** Given a valid date range, when I create a Trip, then the Trip, its days and my Owner membership are saved atomically.
- **US03-AC02:** Given a saved Trip, when I reload the page or API restarts, then my saved Trip is still available.
- **US03-AC03:** Given a Traveler outside the Trip, when I request its private details, then the server hides the resource.
- **US03-AC04:** Given a start date after the end date, when I create a Trip, then validation rejects the request.

### US04 — Update or delete my Trip safely (Priority: P1)

As a Trip Owner, I want to edit dates or delete my Trip with explicit confirmation, so that my planning data changes predictably.

**Independent verification:** Shorten Trip around an existing Activity, submit stale version and delete a Trip with independent Booking.

**Requirement mapping:** FR03, FR06.
**Interface:** PATCH/DELETE /trips/{tripId}.

- **US04-AC01:** Given activities outside a proposed shorter date range, when I update Trip dates, then the server asks me to move or remove those activities first.
- **US04-AC02:** Given a stale Trip version, when I submit an update, then a version conflict is returned instead of overwriting.
- **US04-AC03:** Given an explicit deletion confirmation, when I delete my Trip, then dependent planning records are removed and independent Bookings remain.

### US05 — Manage daily activities (Priority: P1)

As a Trip Owner or Editor, I want to add, edit and remove activities for each day, so that I can maintain a clear daily itinerary.

**Independent verification:** Save valid Activity then attempt a foreign TripDay, inverted time and Viewer request.

**Requirement mapping:** FR04.
**Interface:** POST /trips/{tripId}/days/{dayId}/activities; PATCH/DELETE /trips/{tripId}/activities/{activityId}.

- **US05-AC01:** Given an authorized TripDay, when I save an Activity ending after it starts within that day, then the Activity is persisted.
- **US05-AC02:** Given a TripDay from another Trip, when I submit an Activity to the current Trip, then the request is rejected.
- **US05-AC03:** Given Viewer permission or inactive membership, when I call an Activity write endpoint, then the server rejects the write.

### US06 — Understand and confirm overlapping activities (Priority: P1)

As a Trip planner, I want to see overlapping activity times before saving, so that I can make an informed scheduling choice.

**Independent verification:** Compare 09:00–10:00 against 09:30–10:30 and adjacent 10:00–11:00.

**Requirement mapping:** FR05.
**Interface:** Activity writes with expectedVersion and confirmOverlap.

- **US06-AC01:** Given an existing 09:00–10:00 Activity, when I add 09:30–10:30 without confirmation, then the server returns an overlap warning and does not save yet.
- **US06-AC02:** Given an overlap warning, when I explicitly confirm and resubmit, then the server rechecks rights/version/times and saves the Activity.
- **US06-AC03:** Given an existing 09:00–10:00 Activity, when I add 10:00–11:00, then no overlap warning is returned.

## Functional Requirements

- FR01 Account registration: normalize email, enforce uniqueness, hash passwords and reject public Admin registration.
- FR02 Sessions and profile: valid credentials establish a revocable server session; invalid login returns a generic error. Users may update their display name but not their own role.
- FR03 Trip CRUD: a Traveler creates a private Trip with title, destination, dates and timezone; create TripDays and Owner membership atomically.
- FR04 Activity CRUD: Owner/Editor manage activities with title, day, start/end and notes. Day belongs to Trip; end is after start; no overnight activity in MVP.
- FR05 Overlap: detect intersecting half-open intervals [start,end) within a TripDay; warn and require confirmation before saving. Adjacent intervals are valid without warning.
- FR06 Trip date edits: reject shortening that strands activities; require moving/deleting those activities first. Version conflicts never silently overwrite newer data.

## Business Rules and Open Decisions

BR01–BR08; OP01–OP02. See [business rules](../../docs/business/business-rules.md) and
[open points](../../docs/business/open-points.md). Policies not established in the
source remain proposals. Approval must identify the actual decision owner/date.

## Data Entities

User, Session, Trip, TripMember, TripDay and Activity.

See [data model](data-model.md) and [API contract](contracts/openapi.json).

## Edge Cases

- Register a unique email, then attempt its case/space variant and an Admin role.
- Log in, call /me, update name, log out and retry the old session.
- Create Trip, refresh and query from a different account.
- Shorten Trip around an existing Activity, submit stale version and delete a Trip with independent Booking.
- Save valid Activity then attempt a foreign TripDay, inverted time and Viewer request.
- Compare 09:00–10:00 against 09:30–10:30 and adjacent 10:00–11:00.

## Success Criteria

- Every story's acceptance scenarios above are verified on an identified build.
- Applicable integration cases T01–T05; AC01–AC05 have recorded actual outcomes.
- NFR01–NFR06 apply as relevant; correctness and permission failures block release.
- Tests remain Not Run until evidence exists. No implementation is claimed here.

## Dependencies

None. Provides Trip and membership foundations for features 002–003.
