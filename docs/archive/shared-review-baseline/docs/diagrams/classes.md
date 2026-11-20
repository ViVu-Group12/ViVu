> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Class Diagrams
## How to read
Domain classes describe state and relationships. Multiplicities describe valid business instances. Application classes separate transport, policy and persistence responsibilities; they are not tables.
## Class Diagram 1 Trips and group expenses
![class trip](class_trip.png)
Trip contains days, activities and memberships. Expenses record one payer, while shares allocate obligations to members from the same Trip. Exactly one active membership is Owner.
## Class Diagram 2 Catalog and booking
![class booking](class_booking.png)
Service belongs to Provider; Slot belongs to Service; Booking belongs to Slot and Traveler. A Booking may have one Review. Quantity, snapshots and status belong to Booking, not to the UI.
## Class Diagram 3 Application design
BookingController receives DTO/principal/key and delegates to BookingService. AccessPolicy verifies roles and resource ownership. BookingRepository performs parameterized operations inside transactions. TripService and ExpenseService follow the same separation.
Controllers must not increment reserved independently of Booking creation. The service-layer transaction owns the entire business operation.
