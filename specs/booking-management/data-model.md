> Scope precedence: [Current product scope](../../docs/business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; evidence-required reviews replace the old booking gate.

# Booking Management Data Model

## Entities

Booking, IdempotencyRecord and referenced Service/Slot.

## Shared Authority and Integrity

The complete [database design](../../docs/design/database.md) defines fields,
relationships and retention. Story requirements select the relevant invariants;
this feature split does not change runtime behavior or schemas.

Use UUID keys, UTC timestamps, explicit timezone/date conversion and integer VND.
Protect uniqueness and foreign keys in the database and roles/ownership plus
cross-row business rules in transactions. Check the [API contract](contracts/openapi.json)
for request/response fields.

For planning, TripDay.itineraryVersion and Activity.position govern exact-selection
confirmed ordering. For Booking, reserved never exceeds capacity and cancellation
releases once. For expenses, shares sum to amount and balances sum to zero. For
reviews, unique Booking identity and completed-owner checks are required. Only
the invariants applicable to this feature's entities extend its implementation.
