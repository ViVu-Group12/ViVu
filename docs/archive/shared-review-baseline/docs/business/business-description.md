> Scope precedence: [Current product scope](scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Business Description
## 1. Business overview and scope
ViVu helps travelers organize trips, arrange daily activities, collaborate with friends, reserve tours or activities, record expenses and review completed services. Providers publish services and availability and process their own bookings. Administrators have a separate role boundary.
### 1.1 MVP boundary
The first release includes authentication, trip and itinerary management, Provider service/slot management, service discovery, capacity-safe bookings, invitations and trip permissions, budgets, equal expense splitting and verified reviews. The release must run through the UI, API and persistent database.
Basic dashboards may be deferred. Full complaint management, moderation workflows, real payments or refunds, advanced revenue analytics, flight/hotel integrations, autonomous whole-trip generation, automatic destination selection, guaranteed route optimization, real-time editing, native mobile apps, multiple currencies and debt settlement are outside this release.
### 1.2 Shared terminology
A Trip is a private travel plan with an Owner, date range and timezone. A TripDay is one calendar date in the Trip. An Activity is a manually planned itinerary entry; it does not automatically represent a reservation.
A Service is a Provider's tour or activity. An Availability Slot is one scheduled occurrence with a fixed capacity. A Booking reserves a quantity of places for one Traveler in one Slot.
A TripMember links a Traveler to a Trip and carries Owner, Editor or Viewer permissions. An Expense records an amount paid by one member. ExpenseShare records each participant's obligation. Balance equals money paid minus allocated obligations.
## 2. Business processes
### BP1 Account and access
Users register, sign in, manage their display name and sign out. The server verifies the session, system role and resource scope. Public registration never creates an Admin.
### BP2 Trip and itinerary planning
A Traveler creates a Trip and its days. The Owner and Editors manage activities. The system validates dates, warns about overlapping times and prevents silent overwrites. Deleting a Trip does not delete independent Bookings.
### BP3 Provider catalog management
A Provider drafts a Service, sets prices and availability and publishes it. Unpublished services are hidden from public search. Archiving stops new bookings but preserves existing records.
### BP4 Discovery and booking
A Traveler searches services, selects a future open Slot and quantity and completes simulated checkout. Capacity allocation and booking creation succeed together. The Traveler may cancel under the proposed policy; the owning Provider completes fulfilled bookings.
### BP5 Collaborative planning
An Owner invites Travelers and assigns Editor or Viewer rights. Invite acceptance validates the intended email and token. Permission changes apply to subsequent requests.
### BP6 Budget and shared expenses
The Owner sets a budget, records expenses and selects members who share each expense equally. Historical shares remain stable after membership changes. The system shows total spending, remaining budget and member balances.
### BP7 Reviews and summaries
The owner of a COMPLETED Booking may review it once. Public ratings aggregate valid reviews. Optional dashboards show counts consistent with stored data.
## 3. Roles and responsibilities
| Role | Scope and responsibilities |
|---|---|
| Traveler | Own bookings and eligible private trips; accepts invitations and reviews own completed bookings |
| Provider | Own services, slots and associated booking fulfillment |
| Admin | Seeded system role; optional aggregate dashboard; no implicit access to private trip finances |
| Trip Owner | Trip metadata, itinerary, invitations, permissions, budget, expenses and trip deletion |
| Trip Editor | Read trip data and edit itinerary |
| Trip Viewer | Read trip data without modification |
The proposed MVP uses one system role per account and allows only Travelers to join Trips. Every Trip has exactly one active Owner. Ownership transfer is deferred.
## 4. Ownership and access decisions
A Provider cannot edit another Provider's Service. A Traveler cannot read another Traveler's Booking. Sharing a Trip does not automatically share personal Booking records. Trip and expense access requires active membership. Financial history for inactive members remains visible to current authorized members.
## 5. Business relationships for the conceptual ERD
- ER1: one User has one proposed system role and multiple Sessions; normalized email is unique.
- ER2: one User owns zero or more Trips; each Trip has one Owner.
- ER3: Users and Trips form a many-to-many relationship through TripMember.
- ER4: a Trip contains one or more TripDays, with a unique date per Trip.
- ER5: a TripDay contains zero or more Activities.
- ER6: a Trip issues zero or more Invitations with an email, role and expiry.
- ER7: a Provider owns zero or more Services.
- ER8: a Service offers zero or more Slots; a Slot receives zero or more Bookings.
- ER9: every Booking belongs to one Traveler and one Slot and preserves its quoted price.
- ER10: a Trip has Expenses; each Expense has one payer from that Trip.
- ER11: an Expense has one or more ExpenseShares for members of that Trip.
- ER12: a Booking has at most one Review.
- ER13: idempotency records are scoped to the requesting User and operation.

## Planning assistance scope update

Users choose the places and activities themselves. LLM assistance may suggest an order or a reasonable route only within that explicit selection. It must not choose new destinations, add or remove activities, generate a whole Trip from a free-form prompt, or save changes without an authorized user's explicit confirmation. Manual planning remains fully usable when assistance is unavailable.

This boundary follows the user's scope correction on 20 November 2026. Inclusion in a particular sprint, estimates, model vendor and routing data source remain to be agreed; the original Agile story points are not silently increased.
