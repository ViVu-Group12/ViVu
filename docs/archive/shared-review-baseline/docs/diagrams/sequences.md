> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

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

## Sequence 5 Selected-activity ordering

1. Owner/Editor selects existing Activities from one day and sends selected IDs plus the day version.
2. API checks permission and selection, calls the assistance adapter without write privileges and validates the exact returned ID set.
3. UI renders a read-only preview. Dismissal or service failure ends without persistence.
4. User explicitly confirms the desired order; API locks the day, rechecks current version/rights/IDs and atomically updates selected positions.
5. Stale versions return conflict; dates/times and unselected entries remain unchanged.
