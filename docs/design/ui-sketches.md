# UI Sketches
These are functional wireframes. They define navigation, fields, actions and states; final visual details are to be refined in the team's prototype.
## UI 1 Sign in and registration
![ui accounts](../diagrams/ui_accounts.png)
Email and password lead to sign-in. Registration adds display name and Traveler/Provider selection. Do not expose Admin registration. Wrong credentials return a generic error. Traceability: UC01, T01–T02.
## UI 2 My Trips and itinerary
![ui trip](../diagrams/ui_trip.png)
My Trips lists title, destination, dates and membership role. Trip detail groups Activities by day. Owner edits metadata; Owner/Editor edit activities; Viewer sees read-only content. Show explicit overlap confirmation and stale-version recovery. Traceability: UC02–UC03, T03–T05/T13.
## UI 3 Catalog and booking
![ui booking](../diagrams/ui_booking.png)
Filters include keyword, destination and price; sort by price/rating. Detail shows published Service information, slots, available places, quantity and server total. Checkout clearly states simulation. Reuse the same key on retry. Booking detail exposes cancellation/review only when eligible. Traceability: UC04–UC07.
## UI 4 Provider portal
Services list includes DRAFT/PUBLISHED/ARCHIVED, edit/publish/archive actions and Slot management. Slot rows show start/end, capacity, reserved and open status. Booking rows show quantity/state and eligible Complete action. Server always verifies permissions and time.
## UI 5 Members and expenses
![ui expense](../diagrams/ui_expense.png)
Owner invites by email and Editor/Viewer role, copies/revokes link and changes member permissions. Budget/expense screen shows amount, payer, participants, total and balances. Inactive historical members are labeled. Positive balance means receivable; negative means payable. Traceability: UC08–UC09.
## UI 6 Verified review and optional dashboard
Review form shows eligible Booking, rating 1–5 and content limit. A duplicate response shows the existing review rather than implying a second save. Optional dashboard shows scoped counts, not paid revenue.
## Points for the team to confirm
Agree final field limits, error copy, accessible labels, responsive behavior and loading/empty states. Financial mutation rights and cancellation policy remain subject to Open Points.
