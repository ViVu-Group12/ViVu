# service-discovery Shared Data Model

DiscoveryRecord with stable ID, kind, name, region, optional indicative price, provenance and known update time. Ingredient and cross-contact knowledge preserve unknown states. Data source/curation/ratings are not inferred from former Provider data.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). Provider profiles and owned listings are specified separately in [Provider Management](../provider-management/data-model.md); they never grant private Trip access. Reservation, Slot inventory and Booking-verification models remain excluded.
Requests/results are defined in [the contract](contracts/openapi.json).

## Provider-origin publication

US023 links one stable listing to a DiscoveryRecord. Provider-origin public eligibility is the conjunction of approved current profile, approved current listing, visible moderation and nonarchived state. Apply it before filters, totals/pagination, natural-language retrieval and details; source-curated records remain independent. Persist provenanceKind SOURCE_CURATED/PROVIDER_SUBMITTED with evidence and update time. Never expose private owner/contactEmail/audit data in public projections. Approval does not establish ingredient evidence or safety. Preserve historical itinerary/review references on withdrawal. See [Provider model](../provider-management/data-model.md).

## Provider information for a Goong place

- Keep the Goong record and its stable ID as the base for a place already in the catalog. Link at most one eligible Provider listing to it through a confirmed, kind-compatible place match using the stable source place identifier. A name or address match alone is insufficient. An unconfirmed link cannot change the Goong record.
- Build one public view using the current approved listing. Prefer its supplied public display name, description, address, contact, category-specific prices, menu and photos, where applicable. If a field is absent, use the corresponding Goong value if available. Keep each photo and its attribution together. Provider fields cannot change source identity, coordinates, ratings, ingredient or cross-contact evidence, or source attribution.
- Resolve the effective public fields before filtering, totals and pagination, and use the same view for direct detail and natural-language discovery. Retain field origin and update time when known. If the listing or link becomes ineligible, withhold its values and return the still-eligible Goong record under the same public ID. A Provider-only record follows ordinary publication rules and has no Goong fallback.
