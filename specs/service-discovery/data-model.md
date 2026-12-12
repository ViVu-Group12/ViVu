# service-discovery Shared Data Model

DiscoveryRecord with stable ID, kind, name, region, optional indicative price, provenance and known update time. Ingredient and cross-contact knowledge preserve unknown states. Data source/curation/ratings are not inferred from former Provider data.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). Provider profiles and owned listings are specified separately in [Provider Management](../provider-management/data-model.md); they never grant private Trip access. Reservation, Slot inventory and Booking-verification models remain excluded.
Requests/results are defined in [the contract](contracts/openapi.json).

## Provider-origin publication

US023 links one stable listing to a DiscoveryRecord. Provider-origin public eligibility is the conjunction of approved current profile, approved current listing, visible moderation and nonarchived state. Apply it before filters, totals/pagination, natural-language retrieval and details; source-curated records remain independent. Persist provenanceKind SOURCE_CURATED/PROVIDER_SUBMITTED with evidence and update time. Never expose private owner/contactEmail/audit data in public projections. Approval does not establish ingredient evidence or safety. Preserve historical itinerary/review references on withdrawal. See [Provider model](../provider-management/data-model.md).
