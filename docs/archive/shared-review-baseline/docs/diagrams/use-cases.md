> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Use Case Diagrams
## How to read
Actors are shown outside the system boundary; ovals represent user goals and connecting lines indicate participation. Owner/Editor/Viewer denote contextual Trip permissions. The diagrams cover the proposed MVP and do not add new scope.
## Use Case 1 Accounts and travel planning
![usecase trip](usecase_trip.png)
UC01 establishes a session. UC02 manages Trip metadata. UC03 manages itinerary. UC08 governs collaboration. UC09 controls shared financial entry. Read-only access does not imply write access.
## Use Case 2 Provider services and reservations
![usecase booking](usecase_booking.png)
UC04 is Provider-owned catalog management; UC05 is Traveler checkout; UC06 belongs to the booking Traveler; UC07 belongs to the Service's Provider; UC10 requires a completed personal Booking.
Dashboard participation for Provider/Admin is optional under WBS 3.5. Admin does not gain implicit rights to execute Traveler or Provider operations.

## Use Case 3 Bounded ordering assistance

UC11 is a supplementary Owner/Editor flow: manually select existing day Activities → read-only suggestion preview → explicit acceptance or rejection. It is an addition to UC03, not an autonomous planning actor. Viewer cannot request or apply a preview. No model chooses destinations or creates Activities.
