> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# System-wide Requirements Outline
## 1. Users and roles
Traveler, Provider and Admin are system roles. Owner, Editor and Viewer are memberships scoped to one Trip. Authentication never replaces ownership/membership checks.
## 2. Functional requirements
FR01–FR02: accounts and access. FR03–FR06: Trips and itinerary. FR07–FR09: Provider catalog and discovery. FR10–FR15: Bookings. FR16–FR18: membership. FR19–FR22: budget and expenses. FR23–FR24: reviews. FR25: optional dashboard.
## 3. Decisions on open business points
OP01–OP12 remain pending. OP13 records the user-confirmed manual-first planning boundary; vendor, routing data, estimates and scheduling are still open. The detailed SRS uses their proposed defaults so flows and tests can be reviewed concretely. Changes must update business rules, acceptance criteria, data design and tests together.
## 4. Non-functional requirements
- NFR01 Authorization: test every protected endpoint for role and resource scope.
- NFR02 Consistency: preserve 0 ≤ reserved ≤ capacity and atomic booking/expense changes under concurrency and rollback.
- NFR03 Performance proposal: at 20 concurrent users and 1,000 services/10,000 bookings, p95 catalog/trip reads ≤2 seconds and booking creation ≤3 seconds; record hardware and test duration.
- NFR04 Usability: support 375px mobile and 1440px desktop viewports, labeled fields, keyboard use and meaningful loading/empty/error states.
- NFR05 Security: HTTPS on staging, rate-limited login, hashed passwords, server sessions, HttpOnly/Secure/SameSite cookies, CSRF protection and secret-free logs.
- NFR06 Delivery: fresh database migration, upgrades from prior sprint data, repeatable seed and documented startup.
## 5. Constraints and assumptions
No real payment, external supplier integration or SMTP dependency is required. One timezone is recorded per Trip; timestamps are stored in UTC. VND is the proposed MVP currency. All performance targets and technology choices are unmeasured proposals until verified.

## Bounded planning assistance requirements

FR26 Selected-activity assistance: Owner/Editor selects at least two existing Activities in one TripDay. LLM may return an ordering and route hints containing exactly those IDs, without additions, omissions, duplicates, date/time edits or persistence. Reject empty/free-form-only requests and foreign resources; service failure leaves the manual itinerary unchanged.

FR27 Confirmed ordering: manual reorder and explicit acceptance of a preview use the same authorized, version-checked write. Preserve every Activity and unselected relative order; selected Activities occupy their existing positions in the proposed order. Stale day versions conflict; revalidate any explicit time edits through the existing overlap rules. Route hints are estimates, never a guarantee of feasibility, opening hours, travel time or optimality.
