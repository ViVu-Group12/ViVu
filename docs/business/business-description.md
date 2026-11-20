# Business Description

Authority: [current scope](scope-update.md). The product supports discovery and
planning, not an internal travel-commerce marketplace.

## Processes

- BP1 Account/access: public Traveler registration, sessions and private-resource policies.
- BP2 Trip planning: user-selected places and Activities, day scheduling, overlap warnings
  and optional read-only ordering hints with explicit confirmation.
- BP3 Discovery: manual and natural-language filters retrieve eligible records with provenance,
  known freshness and ingredient/cross-contact uncertainty. Users can correct interpretation.
- BP4 External contact: validated establishment website or phone; no reservation/status/checkout.
- BP5 Collaboration: email-bound invitations and active Owner/Editor/Viewer permissions.
- BP6 Expenses: Owner records budget/payer/participants; shares reconcile in integer VND.
- BP7 Review reading/summary: authorized available reviews produce attributed overview,
  pros/cons and notable details; review authoring requires a receipt/invoice or visit photo; publication details remain open.

## Roles and Relationships

Traveler and the proposed Admin role are system roles. Owner/Editor/Viewer are
per-Trip permissions. No Provider account exists. Trip has days, Activities and
members. Expenses link same-Trip payer and share participants. DiscoveryRecord
represents a destination, food, restaurant or hotel with source evidence. Review
evidence and summary versioning do not depend on a completed Booking.

## Boundaries

Search does not mutate an itinerary. A contact click is not a reservation. The
model cannot select destinations or save a Trip automatically. Unknown allergy
evidence is never verified safe. Summaries do not verify allegations or infer
service use. Data ingestion, review eligibility, moderation and revised estimates
remain open. See the status inventory before implementing any older story.
