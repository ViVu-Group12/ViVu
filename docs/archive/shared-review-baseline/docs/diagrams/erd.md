> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Entity Relationship Diagrams
## How to read
Each entity has one stable identifier. Relationships are labeled with cardinalities. Membership links a User and Trip, while Booking links a Traveler and Slot. Cross-entity business rules require transaction checks in addition to foreign keys.
## ERD 0 Overview
![erd overview](erd_overview.png)
Identity and access connect to planning and catalog. Booking history is independent of Trip deletion. Review service identity is derived through Booking → Slot → Service.
## ERD 1 Trips and shared expenses
![erd trip](erd_trip.png)
One Trip has many Days, Members and Expenses. A Day has Activities. ExpenseShare links an Expense to its participants; payer references a TripMember. All these financial members must belong to the same Trip.
## ERD 2 Catalog and reservations
![erd booking](erd_booking.png)
One Provider owns many Services; a Service offers many Slots; each Slot receives many Bookings. Each Booking belongs to one Traveler and has zero or one Review.
Session, Invitation and IdempotencyRecord support authentication, membership acceptance and reliable retries. See the Database Design dictionary for all fields and constraints.
