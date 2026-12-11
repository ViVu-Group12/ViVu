# service-discovery Shared Data Model

DiscoveryRecord with stable ID, kind, name, region, optional indicative price, provenance and known update time. Ingredient and cross-contact knowledge preserve unknown states. Data source/curation/ratings are not inferred from former Provider data.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). No Provider, reservation,
Slot inventory or Booking-verification model is part of active implementation.
Requests/results are defined in [the contract](contracts/openapi.json).

The issue 33 demo stores the manually curated catalog records in `discovery_records`,
with unique provider IDs, coordinates, categories, nullable VND indicative price,
validated contacts, eligibility and separate fetched/source-update timestamps.
Ratings and dietary evidence remain explicitly unknown. See the
[ingestion and freshness policy](../_shared/design/discovery-catalog.md) for
bounded coverage, repeatable local seeding and the remaining issue 32 production decisions.
