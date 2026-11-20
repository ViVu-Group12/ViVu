> Scope precedence: [Current product scope](scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Business Rules
Rules labeled Source are directly grounded in the project files. Proposed details require confirmation; they are not recorded team approvals.
BR01 System roles (Source): Traveler, Provider and Admin are distinct roles.
BR02 Protected access (Source, WBS 1.6): authentication and role guards protect private functions.
BR03 Account uniqueness (Proposed): normalized email is unique; public registration cannot request Admin.
BR04 Role assignment (Proposed): one system role per account in the MVP.
BR05 Trip ownership (Proposed): exactly one active Owner; no ownership transfer in the MVP.
BR06 Trip timing (Proposed): start date does not follow end date; activities remain inside one TripDay and end after they start.
BR07 Overlap warning (Source, WBS 1.7; confirmation policy Proposed): overlapping intervals are warned, not prohibited after explicit confirmation; adjacent intervals do not overlap.
BR08 Date changes (Proposed): shortening a Trip cannot silently remove out-of-range activities.
BR09 Service ownership (Source, WBS 2.6): Providers edit only their own services.
BR10 Publication (Source, WBS 2.4): only PUBLISHED services are publicly searchable.
BR11 Slot capacity (Source, WBS 2.3/2.5; numeric details Proposed): capacity is a positive integer and cannot fall below allocated places.
BR12 Concurrency (Source, WBS 2.5–2.6): parallel requests must not overbook.
BR13 Checkout (Source, WBS 2.5): checkout is simulated; no real payment is collected.
BR14 Confirmation (Proposed): successful simulated checkout creates CONFIRMED directly; no pending capacity hold.
BR15 Cancellation (Proposed): the booking owner may cancel CONFIRMED before slot start; release places exactly once.
BR16 Completion (Proposed): the owning Provider completes CONFIRMED at or after slot end. CANCELLED and COMPLETED are terminal.
BR17 Historical price (Proposed): Booking snapshots unit price, quantity, total and slot times.
BR18 Request retry (Proposed): the same user, operation, idempotency key and payload produce the same result; a changed payload conflicts.
BR19 Collaboration (Source, WBS 3.2): Owner invites; Editor edits itinerary; Viewer cannot modify.
BR20 Invitations (Proposed): an invitation is email-bound, single-use, revocable and expires after seven days.
BR21 Expense scope (Source, WBS 3.3): track budgets and split shared expenses equally.
BR22 Expense authority (Proposed): only Owner edits expenses; use integer VND and a nonempty selected participant set.
BR23 Rounding (Proposed): allocate floor(amount/n) to each participant and distribute remaining dong by ascending member ID; store historical allocations.
BR24 Reconciliation (Source, WBS 3.3; budget behavior Proposed): shares total the expense and member balances total zero; exceeding budget warns but does not block recording.
BR25 Verified reviews (Source, WBS 3.4): only the owner of a COMPLETED Booking may review that Booking once.
BR26 Review format (Proposed): integer rating 1–5, content up to 2,000 characters; create/read only in the MVP.
BR27 Optional dashboard (Source, WBS 3.5): defer dashboards if core testing slips.
BR28 Independent records (Proposed): Bookings do not automatically create Activities or Expenses.
BR29 Historical preservation (Proposed): do not hard-delete Services/Slots with Bookings; deleting a Trip never deletes independent Bookings.
BR30 Retention (Proposed): no automatic deletion of accounts or booking history; the Owner may explicitly delete a Trip and its dependent planning records.

BR31 Manual-first selection (User scope correction, 20 November 2026): Users choose the places and activities themselves. LLM assistance may suggest an order or a reasonable route only within that explicit selection. It must not choose new destinations, add or remove activities, generate a whole Trip from a free-form prompt, or save changes without an authorized user's explicit confirmation. Manual planning remains fully usable when assistance is unavailable.

BR32 Explicit application (Derived design proposal): ordering suggestions are read-only previews. Only Owner/Editor may confirm a same-day ordering using the current day itinerary version. Invalid output, timeout, rejection or a stale preview cannot change the itinerary.
