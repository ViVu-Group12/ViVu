> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Database Design
## Mapping from the ERD
Use UUID primary keys, UTC timestamptz for instants and date for calendar days. Store money as integer VND using BIGINT, never floating point. Expose large money values as digit strings if needed to preserve JSON precision. Product maximums must be agreed before final DDL.
Use snake_case table/column names in physical mappings. Add created_at/updated_at where appropriate. The dictionary is a proposed schema, not evidence of migrations already applied.
## Tables by domain
| Entity | Main fields | Rules |
|---|---|---|
| User | id, emailNormalized, passwordHash, displayName, role | Unique email; TRAVELER/PROVIDER/ADMIN |
| Session | id, userId, tokenHash, expiresAt, revokedAt | User FK; unique token hash |
| Trip | id, ownerId, title, destination, startDate, endDate, timezone, budget, version | Dates ordered; budget ≥0 |
| TripMember | id, tripId, userId, role, status | Unique(tripId,userId); one active Owner |
| TripDay | id, tripId, date | Unique(tripId,date) |
| Activity | id, tripDayId, title, startAt, endAt, note, version | endAt > startAt; within TripDay |
| Invitation | id, tripId, emailNormalized, role, tokenHash, expiresAt, acceptedAt, revokedAt | Unique token hash; Editor/Viewer only |
| Service | id, providerId, title, description, destination, type, price, status | Nonnegative price; publication enum |
| AvailabilitySlot | id, serviceId, startAt, endAt, capacity, reserved, isOpen | 0 ≤ reserved ≤ capacity; capacity>0 |
| Booking | id, travelerId, slotId, quantity, unitPrice, totalPrice, slotStartSnapshot, slotEndSnapshot, status, cancelledAt, completedAt | quantity>0; totalPrice=unitPrice×quantity |
| IdempotencyRecord | id, userId, operation, key, payloadHash, result, resourceId | Unique(userId,operation,key) |
| Expense | id, tripId, payerMemberId, amount, description, incurredOn | amount>0; payer within Trip |
| ExpenseShare | expenseId, memberId, amount | Composite PK; amount≥0; sum=expense |
| Review | id, bookingId, rating, content, createdAt | Unique bookingId; rating 1–5 |
## Rules the database enforces beyond keys
- Email uniqueness and membership uniqueness use unique constraints.
- A partial unique index enforces at most one active Owner per Trip; application transactions ensure exactly one exists.
- CHECK constraints enforce positive quantity/capacity, nonnegative shares and valid rating/state domains.
- Booking Review has a unique booking_id; idempotency uses a unique user/operation/key.
- Composite foreign keys should protect same-Trip financial links where practical.
- Cross-row allocation totals, correct roles, eligibility and transition timing require service/transaction enforcement.
## Indexes and deletion policies
Index member access by user/status, days by Trip/date, activities by day/start, published Services by destination/price, Slots by service/start, Bookings by Traveler/date and Slot/status, and Expenses by Trip.
Do not hard-delete Service/Slot records with Bookings. Trip deletion removes its dependent planning/financial records in foreign-key order, but not independent Bookings. Deactivate financially referenced members; preserve their share history.
## Transaction invariants
1. Exactly one active Owner matches Trip.ownerId.
2. reserved equals the sum of quantities for CONFIRMED and COMPLETED Bookings.
3. Each Expense's shares total its amount; all group balances sum to zero.
4. Every child resource belongs to the supplied parent Trip or Service.
5. Failed writes leave no partial Booking/Expense/Invite acceptance.
## Booking state model
![state booking](../diagrams/state_booking.png)
Successful simulated checkout enters CONFIRMED. Owner cancellation before start enters CANCELLED. Provider completion from end enters COMPLETED. Terminal states cannot reopen. Failed checkout creates no Booking.
## Migration plan
Sprint 1: User, Session, Trip, TripMember, TripDay, Activity. Sprint 2: Service, Slot, Booking, IdempotencyRecord. Sprint 3: Invitation, Expense, ExpenseShare, Review. Test fresh creation and upgrades using representative previous-sprint records.

## Manual-first assistance data addendum

No autonomous-plan entity or model write credential is introduced. Suggestion previews need not be stored.

- TripDay.itineraryVersion: nonnegative integer, incremented on Activity changes and relevant day/date changes.
- Activity.position: stable display order within TripDay; unique(tripDayId,position). Positions and all reorder changes are updated atomically under a day lock.
- A selected subset reuses its existing sorted positions in the accepted order, preserving all unselected entries and their relative order.

Model response IDs must equal the selected ID set exactly. Reordering alone does not change startAt/endAt, dates, budgets or bookings. No coordinates, routing provider or travel-time persistence is assumed until OP13 is resolved.
