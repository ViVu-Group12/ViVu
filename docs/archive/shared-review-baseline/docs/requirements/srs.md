> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Software Requirements Specification Version 1
## 1. Introduction
This SRS defines externally observable behavior for ViVu's proposed MVP. Its audience is the project team, reviewers and instructor. Scope comes from the proposal and Agile release plan; unresolved policy defaults are identified in Open Points.
## 2. Overall description
ViVu is a browser-based client/API/database system. System roles and Trip permissions are separate. Core planning, booking and expense records persist. Payment and cancellation behavior is a project simulation, not a commercial payment policy.
## 3. Use cases in this version
| ID | Use case | Actor | Sprint |
|---|---|---|---|
| UC01 | Register, sign in and sign out | Guest/User | 1 |
| UC02 | Manage a Trip | Traveler/Owner | 1 |
| UC03 | Manage day activities | Owner/Editor | 1 |
| UC04 | Publish services and slots | Provider | 2 |
| UC05 | Discover and book a service | Traveler | 2 |
| UC06 | Cancel a Booking | Booking owner | 2 |
| UC07 | Complete a Booking | Owning Provider | 2 |
| UC08 | Invite and manage members | Owner/Traveler | 3 |
| UC09 | Record and split expenses | Owner | 3 |
| UC10 | Review a completed Booking | Booking owner | 3 |
## 4. Functional requirements
FR01 Account registration: normalize email, enforce uniqueness, hash passwords and reject public Admin registration.
FR02 Sessions and profile: valid credentials establish a revocable server session; invalid login returns a generic error. Users may update their display name but not their own role.
FR03 Trip CRUD: a Traveler creates a private Trip with title, destination, dates and timezone; create TripDays and Owner membership atomically.
FR04 Activity CRUD: Owner/Editor manage activities with title, day, start/end and notes. Day belongs to Trip; end is after start; no overnight activity in MVP.
FR05 Overlap: detect intersecting half-open intervals [start,end) within a TripDay; warn and require confirmation before saving. Adjacent intervals are valid without warning.
FR06 Trip date edits: reject shortening that strands activities; require moving/deleting those activities first. Version conflicts never silently overwrite newer data.
FR07 Service CRUD: Provider manages own title, description, destination, type, nonnegative price and DRAFT/PUBLISHED/ARCHIVED status.
FR08 Availability: Provider manages future slots and positive integer capacity. Capacity cannot fall below reserved. Slots with Bookings cannot be deleted or rescheduled; they may close to new reservations.
FR09 Discovery: list only PUBLISHED services, with keyword/destination/price filters, price/rating sorting and pagination. No-review services show an explicit unrated state.
FR10 Booking eligibility: require Traveler login, positive integer quantity, published Service, future open Slot and sufficient remaining places.
FR11 Simulated checkout: success creates CONFIRMED and allocates places in one transaction; failure creates no Booking and holds no places.
FR12 Price snapshot: preserve unit price, quantity, total and slot times. Later Service price changes do not alter existing Bookings.
FR13 Booking scope: Traveler sees own Bookings; Provider sees only Bookings associated with own Services.
FR14 Transitions: Traveler cancels CONFIRMED before slot start and releases places once; Provider completes CONFIRMED from slot end. CANCELLED/COMPLETED are terminal.
FR15 Retry and concurrency: never overbook. Same idempotency key/payload returns the prior result; changed payload conflicts. Duplicate cancellation cannot release twice.
FR16 Invitations: Owner creates a single-use token tied to normalized email and Editor/Viewer role, expiring after seven days; Owner may revoke it.
FR17 Acceptance: only a signed-in Traveler with the matching email accepts an active invitation; no duplicate TripMember is created.
FR18 Membership enforcement: check active membership and trip role on every request; deactivation takes effect on subsequent requests. Preserve members referenced by financial history.
FR19 Expense input: Owner sets nonnegative budget and records positive integer-VND expenses with one active payer and a nonempty set of active participants from the Trip.
FR20 Equal allocation: use floor(amount/n), then distribute the remaining dong by ascending member ID. Persist each share when the Expense is saved.
FR21 Totals: total spending equals stored Expenses; budget remaining may be negative. Balance = total paid minus total allocated; group balances sum to zero including historical inactive members.
FR22 Expense changes: Owner edits/deletes Expense and its shares atomically. Membership changes do not recalculate historical shares. Booking does not automatically create an Expense.
FR23 Verified review: only the owner of a COMPLETED Booking creates one Review for that Booking; rating is integer 1–5 and content is at most 2,000 characters.
FR24 Rating display: aggregate valid Review ratings and counts; no edit/delete/moderation workflow in proposed MVP.
FR25 Optional dashboard: Provider sees own service and booking counts by state; Admin sees system aggregates. Counts reconcile with stored data and do not imply paid revenue.
## 5. Acceptance criteria
AC01 Register a new email and sign in; duplicate normalized email is rejected.
AC02 Unauthenticated or wrong-role requests return 401/403 with no mutation.
AC03 Create a Trip and Activity; reload and restart API without losing data.
AC04 09:00–10:00 versus 09:30–10:30 warns; 10:00–11:00 is adjacent and does not.
AC05 Owner-confirmed Trip deletion preserves independent Booking records.
AC06 Draft Services stay hidden in search and public detail; another Provider cannot edit.
AC07 Archiving stops new Bookings but preserves existing ones.
AC08 Two distinct requests for the last place yield exactly one successful Booking.
AC09 Valid cancellation restores places once; invalid transitions change neither state nor capacity.
AC10 Editor edits itinerary but cannot invite/delete Trip; Viewer cannot modify through direct API calls.
AC11 Split 100,000 VND among three ordered member IDs as 33,334/33,333/33,333; shares reconcile and balances sum to zero.
AC12 Concurrent duplicate reviews create one record; a different completed Booking may receive a separate review.
## 6. Detailed use case specifications
### UC01 Register and sign in
Actor: Guest/User.
Preconditions: No active session; account service is available.
Main flow: Enter email, name, password and Traveler/Provider role. Validate and create a unique account. Submit credentials; verify password and create session. Sign out revokes session.
Alternatives and errors: Duplicate email, invalid input and Admin role are rejected. Incorrect credentials return a generic error.
Postconditions: A valid session exists only after successful authentication.
Traceability: FR01–02; AC01–02; T01–02.
### UC02 Manage a Trip
Actor: Traveler/Owner.
Preconditions: Traveler session; Owner permission for metadata edits/deletion.
Main flow: Enter title, destination, dates and timezone. Validate dates and atomically create Trip, Owner membership and days. On edits check version and activities before saving. Confirm deletion explicitly.
Alternatives and errors: Invalid date range or stranded activities blocks save. Stale version conflicts. Independent Bookings survive deletion.
Postconditions: Planning data remains consistent; failed writes leave no partial child records.
Traceability: FR03,06; AC03,05; T03–05.
### UC03 Manage day activities
Actor: Owner/Editor.
Preconditions: Active membership and TripDay within the authorized Trip.
Main flow: Enter activity and times. Check role, day and version. Detect overlap. If warning is returned, explicitly confirm and resubmit. Recheck and save.
Alternatives and errors: Viewer/outsider writes fail. end ≤ start is invalid. Adjacent activities do not warn. Stale version never overwrites.
Postconditions: A validated activity is persisted; overlap may remain only after confirmation.
Traceability: FR04–05; AC04,10; T03–05,T13.
### UC04 Publish a Service and Slot
Actor: Provider.
Preconditions: Provider session and ownership of any edited resource.
Main flow: Create DRAFT Service, enter required details and price. Add valid Slot and capacity. Publish; later close slots or archive Service if necessary.
Alternatives and errors: Other Providers are denied. Reject capacity below reserved. Do not reschedule/delete a booked Slot.
Postconditions: Public catalog exposes only eligible published offerings; existing Bookings remain intact.
Traceability: FR07–09; AC06–07; T06,T11.
### UC05 Discover and book
Actor: Traveler.
Preconditions: Published Service, future open Slot; Traveler login at checkout.
Main flow: Search and select Service/Slot. Choose quantity and inspect server-calculated total. Send simulated checkout with idempotency key. Lock/recheck resources, allocate capacity and create CONFIRMED atomically. Return confirmation.
Alternatives and errors: Insufficient capacity or failed checkout creates no Booking/hold. Retry identical key/payload returns prior result. Client-supplied prices are not trusted.
Postconditions: At most capacity places are allocated; snapshots preserve the agreed quote.
Traceability: FR09–12,15; AC08; T06–09.
### UC06 Cancel a Booking
Actor: Booking owner.
Preconditions: CONFIRMED Booking before Slot start.
Main flow: Confirm cancellation. Lock Service, Slot and Booking in the standard order. Recheck owner/status/time. Set CANCELLED and decrement reserved atomically.
Alternatives and errors: Other owners are denied. Too-late or COMPLETED cancellation fails. Repeated cancellation returns current state without another decrement.
Postconditions: Places are released exactly once.
Traceability: FR13–15; AC09; T10–11.
### UC07 Complete a Booking
Actor: Owning Provider.
Preconditions: CONFIRMED Booking at/after Slot end.
Main flow: Select complete, verify Provider ownership, lock resources and recheck time/state. Record COMPLETED and completedAt.
Alternatives and errors: Early completion, cancelled Booking or wrong Provider is rejected. Repeated complete preserves current state.
Postconditions: Booking becomes terminal and eligible for verified review; historical allocation is retained.
Traceability: FR13–14; T10–11,T16.
### UC08 Invite and manage members
Actor: Owner/invited Traveler.
Preconditions: Active Owner; recipient is a Traveler using intended email.
Main flow: Create email-bound Editor/Viewer invitation. Share link. Recipient signs in and accepts. Lock invite and membership, check token/email/expiry, create or reactivate member and consume invite. Owner may change role/deactivate.
Alternatives and errors: Expired/revoked/used token or wrong email fails. Active membership is not duplicated. Owner cannot be removed/demoted. Financial history is retained.
Postconditions: One valid membership is available with the assigned role.
Traceability: FR16–18; AC10; T12–13.
### UC09 Record and split expense
Actor: Owner.
Preconditions: Valid Trip; payer and selected participants active within that Trip.
Main flow: Enter description, integer VND amount, payer and participants. Validate membership. Compute equal shares and deterministic remainder. Save Expense and shares atomically; show budget and balances.
Alternatives and errors: Reject nonpositive amount, empty participants or cross-trip members. Over-budget spending warns. If response is lost, reload before submitting a new expense because expense idempotency is not promised.
Postconditions: Shares sum to amount and group balances sum to zero.
Traceability: FR19–22; AC11; T14–15.
### UC10 Review completed service
Actor: Booking owner.
Preconditions: Own COMPLETED Booking with no Review.
Main flow: Enter rating 1–5 and content within limit. Server checks ownership/status. Insert Review protected by unique bookingId. Update public aggregate.
Alternatives and errors: Reject non-completed/foreign Booking, invalid rating and duplicate review. Concurrent writes yield one record.
Postconditions: One verified Review is attached to the correct Service via Booking.
Traceability: FR23–24; AC12; T16.
## 7. Non-functional requirements
NFR01–NFR06 are defined in Requirements Outline and apply to each delivered increment. Performance thresholds are proposed acceptance targets, not measured results.
## 8. Data and interfaces
Use the Database Design tab for entities, keys and invariants; Architecture defines REST contracts. The API owns prices, permissions, state transitions and financial calculations.
## 9. Decisions and remaining assumptions
OP01–OP12 require team confirmation. Review complete from slot end, pre-start cancellation, one system role and Owner-only expense writes before coding. Release requires mandatory AC01–AC12, integrated Traveler/Provider flows and no Critical/High defects.

## 10. Manual-first planning assistance scope correction

Users choose the places and activities themselves. LLM assistance may suggest an order or a reasonable route only within that explicit selection. It must not choose new destinations, add or remove activities, generate a whole Trip from a free-form prompt, or save changes without an authorized user's explicit confirmation. Manual planning remains fully usable when assistance is unavailable.

### Functional requirements

FR26 Selected-activity assistance: Owner/Editor selects at least two existing Activities in one TripDay. LLM may return an ordering and route hints containing exactly those IDs, without additions, omissions, duplicates, date/time edits or persistence. Reject empty/free-form-only requests and foreign resources; service failure leaves the manual itinerary unchanged.

FR27 Confirmed ordering: manual reorder and explicit acceptance of a preview use the same authorized, version-checked write. Preserve every Activity and unselected relative order; selected Activities occupy their existing positions in the proposed order. Stale day versions conflict; revalidate any explicit time edits through the existing overlap rules. Route hints are estimates, never a guarantee of feasibility, opening hours, travel time or optimality.

### Acceptance criteria

AC13 Select A/B/C and request assistance: the preview contains each ID once, no new place, and no itinerary mutation. Reject an empty selection, a Viewer request and invalid model output.

AC14 Reject a preview or encounter LLM failure: the saved itinerary is unchanged and manual editing still works. Explicit confirmation applies the valid order only at the current day version; stale versions conflict.

### UC11 Preview and confirm an order for selected activities

Actor: Owner/Editor.

Preconditions: active write permission; at least two selected existing Activities from one TripDay; current itineraryVersion.

Main flow: user selects places/activities, requests assistance, reviews the exact-selection preview, then explicitly accepts, rejects or edits it. On acceptance the server checks rights, IDs and version again and saves the order atomically.

Alternatives: reject invalid/duplicate/missing model IDs, foreign TripDay, Viewer, stale version and empty/free-form-only requests. Timeout or rejection preserves the saved itinerary and manual controls. Reordering does not reschedule Activity times; existing overlap validation governs separate explicit time changes.

Postconditions: only a confirmed valid order changes; no Activity is added, removed or moved to another day.

Traceability: FR26–FR27; BR31–BR32; AC13–AC14; T21–T23; trip-itinerary-management/us-007-suggest-selected-activity-order/US007.
