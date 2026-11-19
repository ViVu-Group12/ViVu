# Sequence Diagrams
## Sequence 1 Sign in
![seq login](seq_login.png)
The API normalizes email, verifies the password and persists a session before returning the protected cookie. Failure does not create a session.
## Sequence 2 Capacity-safe booking
![seq booking](seq_booking.png)
After claiming the idempotency key, lock Service then Slot and recheck eligibility. Increment reserved, insert CONFIRMED and persist result together. On checkout failure or insufficient places, create no Booking/hold. A retry cannot repeat the reservation.
## Sequence 3 Invitation acceptance and expense creation
![seq group](seq_group.png)
Invitation acceptance checks intended email and token validity inside the membership transaction. Expense creation locks Trip/members, calculates deterministic shares and saves all financial records atomically.
## Sequence 4 Fulfillment and verified review
![seq review](seq_review.png)
The owning Provider completes a CONFIRMED Booking from slot end. The Traveler then creates a Review, guarded by ownership, completed state and a unique booking key.
Cancellation uses Service → Slot → Booking locks, validates before-start timing and releases quantity once. Activity writes validate permissions, version and overlap, returning a confirmation warning when necessary.
