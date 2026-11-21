# Current Database Design

Authority: [current scope](../business/scope-update.md). Preserve stable IDs and
explicit unknown states; the following remains a design, not executed migrations.

| Domain | Active data and constraints |
|---|---|
| Identity | User with Traveler/Admin role boundary; unique normalized email and credential hash; revocable Session. Public registration cannot choose a role. |
| Planning | Trip with one active Owner; TripMember unique per user/Trip; TripDay unique by date; Activity with valid times, position and version. |
| Ordering | TripDay.itineraryVersion changes on relevant mutations; exact selected-ID permutation; atomic selected positions; no implicit time/date edits. |
| Collaboration | Email-bound single-use/revocable Invitation; active/inactive member state; financial history survives deactivation. |
| Expenses | Expense and same-Trip payer/participants; integer VND; shares total amount; all member balances total zero. |
| Discovery | DiscoveryRecord kind/name/region, optional indicative price/contacts, provenance and known update time; ingredient and cross-contact knowledge remain explicit. |
| Review evidence | Authorized source ID, supplied review text/date/version and provenance; user-authored reviews require no proof or itinerary Activity; optional attachments remain private; publication policy remains open. |
| Summary | Evidence version, distinct reviewed IDs, generated time/coverage and attributed aspect-level claims; invalidate stale evidence results. |

Provider, commercial Service/AvailabilitySlot, internal Booking and payment-hold
IdempotencyRecord are not active entities. Completed-Booking review verification
is not an active relation. No health profile is persisted incidentally by a search;
query/preference retention needs a decision. Existing retention and curation choices
remain open rather than being invented by this design.


Optional review integration: US017 stores Review → ReviewAttachment → private ReviewEvidenceAsset, linked to the author and discovery record. US018 reads eligible public reviews and aggregates. Reviews are optional and require no proof or matching itinerary Activity; optional attachments do not determine review eligibility or establish authenticity. Private attachments are excluded from public reads and US021 inputs. Publication policy and authorized evidence-review roles remain open; visibility changes invalidate aggregates and summary evidence.
