> Scope precedence: [Current product scope](scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# App Functionalities
## BP1 Account and access
- F1.1 Register as Traveler or Provider, sign in and sign out [Guest, User].
- F1.2 View/update own display name and enforce session/role boundaries [User, System].
## BP2 Trip and itinerary management
- F2.1 Create, view, update and delete Trips [Traveler, Owner].
- F2.2 Manage daily activities, validate times and confirm overlap warnings [Owner, Editor].
## BP3 Provider catalog
- F3.1 Create, edit, publish and archive own services [Provider].
- F3.2 Create slots, adjust valid capacity and close slots to new bookings [Provider].
## BP4 Discovery and booking
- F4.1 Search/filter/sort published services and view details [Guest, Traveler].
- F4.2 Reserve available places through simulated checkout [Traveler].
- F4.3 View own bookings and cancel when permitted [Traveler].
- F4.4 View service bookings and mark fulfilled bookings completed [Owning Provider].
## BP5 Collaborative planning
- F5.1 Create/revoke invitations and accept eligible invitations [Owner, invited Traveler].
- F5.2 Change Editor/Viewer permissions and deactivate members [Owner].
## BP6 Budgets and expenses
- F6.1 Set budget and create/update/delete expenses [Owner].
- F6.2 View totals, allocations and member balances [Active trip member].
## BP7 Review and summary
- F7.1 Create verified reviews and view public ratings [Eligible Traveler, Guest].
- F7.2 View service/booking counts [Provider, Admin; optional].
Full user/provider administration, complaints and advanced revenue monitoring remain later scope despite their broader presence in the proposal.

## BP2 Selected-activity assistance

- F2.3 Request an ordering/route preview for explicitly selected existing day Activities [Owner, Editor].
- F2.4 Accept, reject or manually edit that order; only explicit confirmation writes the validated order [Owner, Editor].

Users choose the places and activities themselves. LLM assistance may suggest an order or a reasonable route only within that explicit selection. It must not choose new destinations, add or remove activities, generate a whole Trip from a free-form prompt, or save changes without an authorized user's explicit confirmation. Manual planning remains fully usable when assistance is unavailable.
