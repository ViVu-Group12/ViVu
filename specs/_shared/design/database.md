# Current Database Design

Authority: [current scope](../business/scope-update.md). Preserve stable IDs and
explicit unknown states; the following remains a design, not executed migrations.

| Domain | Active data and constraints |
|---|---|
| Identity | User with Traveler/Provider/Admin role boundary; Provider grant only after approved onboarding; unique normalized email and credential hash; revocable Session. Public registration cannot choose a role. |
| Planning | Trip with one active Owner; TripMember unique per user/Trip; TripDay unique by date; Activity with valid times, position and version. |
| Ordering | TripDay.itineraryVersion changes on relevant mutations; exact selected-ID permutation; atomic selected positions; no implicit time/date edits. |
| Collaboration | Email-bound single-use/revocable Invitation; active/inactive member state; financial history survives deactivation. |
| Expenses | Expense and same-Trip payer/participants; integer VND; shares total amount; all member balances total zero. |
| Discovery | DiscoveryRecord kind/name/region, optional indicative price/contacts, provenance and known update time; ingredient and cross-contact knowledge remain explicit. |
| Review evidence | Authorized source ID, supplied review text/date/version and provenance; user-authored reviews require no proof or itinerary Activity; optional attachments remain private; publication policy remains open. |
| Summary | Evidence version, distinct reviewed IDs, generated time/coverage and attributed aspect-level claims; invalidate stale evidence results. |

ProviderProfile, ServiceListing and DecisionAudit are added under [US022-US027](../../provider-management/README.md), with current-version publication and audit invariants. AvailabilitySlot, internal Booking and payment-hold IdempotencyRecord remain excluded. Completed-Booking review verification
is not an active relation. No health profile is persisted incidentally by a search;
query/preference retention needs a decision. Existing retention and curation choices
remain open rather than being invented by this design.


Review evidence models and visibility invariants follow [System Architecture](architecture.md). Reviews are optional and require no proof or matching itinerary Activity; optional attachments remain private and excluded from public/model reads.

ProviderProfile is unique per owner. Listing publication requires parent and current-content approval, visible moderation and nonarchived state. DecisionAudit commits with every Admin state change. Review moderation increments review-set version atomically so ratings and summaries cannot serve stale visibility. See [Admin model](../../admin-moderation/data-model.md).
