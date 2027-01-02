# service-discovery Shared Data Model

DiscoveryRecord with stable ID, kind, name, region, optional indicative price, provenance and known update time. Ingredient and cross-contact knowledge preserve unknown states. Data source/curation/ratings are not inferred from former Provider data.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). Provider profiles and owned listings are specified separately in [Provider Management](../provider-management/data-model.md); they never grant private Trip access. Reservation, Slot inventory and Booking-verification models remain excluded.
Requests/results are defined in [the contract](contracts/openapi.json).

The current curated catalog stores source-backed records in `discovery_records` with UUID primary keys, unique `provider_id`, coordinates, categories, nullable `bigint` VND indicative price, validated contacts, `eligible`, and separate `fetched_at`/`source_updated_at` timestamps while keeping ratings and dietary evidence explicitly unknown. See [discovery catalog design](../_shared/design/discovery-catalog.md).

## Provider-origin publication

US023 links one stable listing to a DiscoveryRecord. Provider-origin public eligibility is the conjunction of approved current profile, approved current listing, visible moderation and nonarchived state. Apply it before filters, totals/pagination, natural-language retrieval and details; source-curated records remain independent. Persist provenanceKind SOURCE_CURATED/PROVIDER_SUBMITTED with evidence and update time. Never expose private owner/contactEmail/audit data in public projections. Approval does not establish ingredient evidence or safety. Preserve historical itinerary/review references on withdrawal. See [Provider model](../provider-management/data-model.md).

## Provider information for a Goong place

- Keep the Goong record and its stable ID as the base for a place already in the catalog. Link at most one eligible Provider listing to it through a confirmed, kind-compatible place match using the stable source place identifier. A name or address match alone is insufficient. An unconfirmed link cannot change the Goong record.
- Build one public view using the current approved listing. Prefer its supplied public display name, description, address, contact, category-specific prices, menu and photos, where applicable. If a field is absent, use the corresponding Goong value if available. Keep each photo and its attribution together. Provider fields cannot change source identity, coordinates, ratings, ingredient or cross-contact evidence, or source attribution.
- Resolve the effective public fields before filtering, totals and pagination, and use the same view for direct detail and natural-language discovery. Retain field origin and update time when known. If the listing or link becomes ineligible, withhold its values and return the still-eligible Goong record under the same public ID. A Provider-only record follows ordinary publication rules and has no Goong fallback.

## Goong match confirmation

When a Provider supplies an address, find possible Goong places and ask the Provider to confirm the establishment. Use the name, address and map position for confirmation. The address alone cannot authorize replacement. A confirmed stable Goong place ID links the approved listing to the existing place. Prefer supplied approved Provider fields and retain Goong fallback and the original record identity. If all matches are rejected or a successful lookup finds none, publish a separate record after approval. See US023-AC07 through US023-AC09 in the [listing story](../provider-management/us-023-manage-owned-service-listings/spec.md).

## Unified Explore search (issue #118)

These constraints are requirements, not an executed migration or test result.

### Normalized search text

Derive search text from the effective public record: name, address, region, categories, English and Vietnamese place type labels, and eligible restaurant menu item names. Normalize the query and text with the same case, diacritic and `đ`-to-`d` folding. Do not include private Provider fields, draft or withdrawn content, ingredient assumptions or Goong fields that are not in the catalog. If text is stored, update it with the publication change or recheck current eligibility before matching.

### Confirmed Goong identities

A confirmed identity connects one Goong place ID to one DiscoveryRecord UUID. Accepted evidence is:

- the stable ID of a catalog record imported from Goong;
- the Goong place ID confirmed by the owner of the current approved, visible listing under an approved Provider; or
- a reviewed identity for a curated record, with its source, check date and reviewer.

A `curated:<slug>` source ID is not a Goong place ID. Keep it unchanged and record the Goong identity separately. Name, address, coordinates and distance may help a reviewer find a candidate but never confirm it automatically. Issue #119 supplies curated identity evidence; a missing identity remains unmapped.

If an eligible base record and a Provider-only record share the same confirmed Goong ID, the base record is canonical. If several records remain at the same precedence, withhold that suggestion and report a data conflict to operators instead of choosing by name or order. An ineligible record does not take part in resolution.

### Resolution result

Resolution is transient and read-only. The server resolves up to five validated Goong place IDs against all eligible records independently of list pagination. It attaches the public catalog record to a matching suggestion and withholds conflicting suggestions. The web client applies current region, kind, price and allergen filters to the public record and suppresses mismatches. Withdrawn, hidden or unapproved content returns the no-eligible-record outcome without a reason. An operational failure is an error, not an unmapped result.

### Place views and references

| Field | Catalog record | Goong-only place |
|---|---|---|
| Identity | DiscoveryRecord UUID | Goong place ID; never presented as a catalog UUID |
| Price, menu, contact | Effective public value or unknown | Unknown |
| Ingredients and cross-contact | Recorded knowledge state | Unknown |
| Photo | Accepted HTTPS Provider photo, curated `/catalog/` JPEG or placeholder | Placeholder |
| Reviews | Live US018 reads by UUID | Unavailable in ViVu; no request |
| Add to Trip | Unsaved draft with name and coordinates | Unsaved draft with name and coordinates |

Opening, selecting or drafting a Goong-only place does not persist a DiscoveryRecord or identity. Public photos are HTTPS Provider photos or the same-origin curated JPEG paths defined under US009-AC18.

### Hanoi restaurant data from issue #119

An eligible restaurant must match both the UUID and provider ID in the local
restaurant dataset. Only a checked venue identity can resolve a Goong suggestion.
Address-only positions can locate the catalog record on the map. Unresolved
locations stay outside discovery. A current approved Provider override takes
precedence. Curated menu rows preserve approximate prices and ranges in
`priceReference` with a null `priceVnd`. Only exact whole VND amounts become
numeric prices. No menu entry establishes allergy safety.

## Self-collected restaurant photos (issue #119)

A curated restaurant has a stable UUID and provider ID, source address, original menu and one corresponding same-origin JPEG under `/catalog/<slug>.jpg`. A slug contains lowercase ASCII letters, digits and single internal hyphens. Only imported eligible records can expose photos. Keep unverified locations out of the seed until coordinates are confirmed. Provider uploads retain HTTPS validation. Raw price references are not verified numeric prices or allergen evidence.
