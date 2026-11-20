> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# System Architecture
## 1. Overview
Proposed architecture: React/TypeScript web client, NestJS modular monolith and PostgreSQL. One backend deployment contains independently organized domain modules. This is a proposed stack, not a choice already approved in the source.
## 2. Components and responsibilities
![architecture](../diagrams/architecture.png)
Auth/Users establishes identity and server sessions. Trips/Itinerary owns dates and activities. Membership/Invitations controls trip access. Catalog/Availability owns offerings and slots. Booking owns atomic reservations and lifecycle. Expenses owns allocations and balances. Reviews owns eligibility and ratings. Dashboard is optional.
Controllers validate DTOs and HTTP concerns; services enforce business rules; policies check resource scope; repositories perform parameterized database operations inside explicit transactions.
## 3. API structure
Prefix /api/v1. List responses use page, pageSize (1–100), total and items. Validate sort/filter fields against allowed values. Error shape: code, message, optional fieldErrors and requestId. Use 400 for validation, 401 for missing session, 403 for wrong rights, 404 for missing/hidden resources and 409 for business conflicts.
| Group | Routes | Authorization |
|---|---|---|
| Auth | POST /auth/register, /auth/login, /auth/logout; GET/PATCH /me | Public auth; own profile |
| Trips | GET/POST /trips; GET/PATCH/DELETE /trips/{id} | Member read; Owner metadata/delete |
| Activities | POST /trips/{id}/days/{dayId}/activities; PATCH/DELETE /trips/{id}/activities/{activityId} | Owner/Editor; validate parent-child link |
| Members | POST /trips/{id}/invitations; DELETE /trips/{id}/invitations/{inviteId}; PATCH/DELETE /trips/{id}/members/{memberId} | Owner |
| Invite acceptance | POST /invitations/accept | Traveler, matching token/email |
| Catalog | GET /services; GET /services/{id}; GET /services/{id}/reviews | Published public records |
| Provider | GET/POST /provider/services; GET/PATCH /provider/services/{id}; POST /provider/services/{id}/slots; PATCH /provider/slots/{id} | Owning Provider |
| Bookings | POST/GET /bookings; GET /bookings/{id}; POST /bookings/{id}/cancel | Traveler; own records |
| Fulfillment | GET /provider/bookings; POST /provider/bookings/{id}/complete | Owning Provider |
| Expenses | PATCH /trips/{id}/budget; GET/POST /trips/{id}/expenses; PATCH/DELETE /trips/{id}/expenses/{expenseId}; GET /trips/{id}/balances | Member read; Owner write |
| Review | POST /bookings/{id}/review | Owner of completed Booking |
| Dashboard | GET /provider/dashboard; GET /admin/dashboard | Matching role; optional |
Booking accepts slotId, quantity and simulatedCheckoutResult; server derives Traveler and price. Require Idempotency-Key. Activity writes include expectedVersion and confirmOverlap; ACTIVITY_OVERLAP and VERSION_CONFLICT are explicit 409 codes.
## 4. Security and access control
Use hashed passwords and server-side sessions stored in PostgreSQL. Cookies are HttpOnly, Secure over HTTPS and have appropriate SameSite behavior; protect mutating requests against CSRF. Rate-limit login. Never log passwords, sessions or raw invite tokens. Store invitation token hashes.
System role alone is insufficient: verify ownership/membership and nested resource links on every request. Admin is not a bypass for private trip/expense records.
## 5. Transactions and concurrency
Booking: claim idempotency key, lock Service then Slot, recheck publication/time/capacity, and create Booking plus reserved increment atomically. Preserve a successful result with its key. Failed checkout creates no capacity allocation.
Cancel/complete: read resource IDs, then lock Service → Slot → Booking and recheck state. Cancellation decrements once; complete retains historical allocation. All capacity and publication updates follow consistent locking.
Expenses: lock Trip, members in ID order and Expense; persist Expense and shares together. Activity writes lock Trip/TripDay while checking overlap/version. Detect stale writes rather than silently replacing data.
## 6. Deployment and operations
![deployment](../diagrams/deployment.png)
Docker Compose starts the web/API/database. A reverse proxy serves static frontend and routes HTTPS requests. Keep database data in a persistent volume; backups must exist outside that volume. CI runs lint, build and relevant tests.
Migrate incrementally: Sprint 1 adds accounts/planning, Sprint 2 catalog/booking, Sprint 3 invitations/expenses/reviews. Test upgrades against prior data. Seed is repeatable. Back up before release and rehearse restoration into a separate environment.
## 7. Architecture decisions
Prefer one modular backend over microservices for the available schedule. Use relational constraints and transactions for integrity; a UI disabled button is not an integrity mechanism. Booking checkout makes no external payment network call.

## Bounded planning assistance component and API

Users choose the places and activities themselves. LLM assistance may suggest an order or a reasonable route only within that explicit selection. It must not choose new destinations, add or remove activities, generate a whole Trip from a free-form prompt, or save changes without an authorized user's explicit confirmation. Manual planning remains fully usable when assistance is unavailable.

A stateless assistance adapter receives only the explicitly selected Activities and route preferences. Validate output against the input ID set before presenting it. Never give the model write access to Trips, bookings or expenses. Manual reorder uses the same deterministic write service as accepting a suggestion.

- POST /trips/{tripId}/days/{dayId}/ordering-suggestions: selectedActivityIds, expectedVersion and optional transport preference; returns orderedActivityIds, baseVersion, rationale and unverified route hints. No write.
- PATCH /trips/{tripId}/days/{dayId}/activity-order: selectedActivityIds, orderedActivityIds, expectedVersion; applies only after explicit UI confirmation or manual reorder, with Owner/Editor permission and day-level version check.

Use TripDay.itineraryVersion and Activity.position. Selected Activities replace only their original sorted positions; unselected relative order, dates and times remain unchanged. Increment the day version after any day activity add/delete/edit/reorder or relevant Trip date change. On stale input return 409; on assistance service failure return 503 with no mutation.
