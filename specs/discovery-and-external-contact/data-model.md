# Discovery Data Model

US020 uses the shared `discovery_records` catalog. Contact reads return nullable
validated HTTP(S) website and normalized telephone values with source evidence;
they create no reservation or contact-tracking record. See the
[catalog implementation policy](../_shared/design/discovery-catalog.md).

See [current data and architecture direction](../_shared/business/scope-update.md).

DiscoveryRecord: id, kind, name, region, optional indicative price, source, updatedAt, optional websiteUrl and phone. Food evidence: ingredients, allergens, ingredientKnowledge and crossContactKnowledge. Knowledge states distinguish known, unknown and conflicting evidence. Provider-origin records follow [Provider publication eligibility](../provider-management/data-model.md); no Slot or Booking entity is introduced.
US019 can associate a record with several experience interests and one normalized place type. Map coordinates are optional, and links retain their source attribution. Cuisine region guides knowledge and search terms separately from the geographic search area. A query turn is transient and may return evidence excerpts, result groups and one clarification. Hard exclusions remain separate from ranking preferences. A provider result does not establish absence of allergens, accessibility or an unreported attribute.

## Menu warnings

Discovery records can include menuAllergy from the eligible curated source. The knownAllergens field lists explicit and reviewed mentions. Possible allergens are review candidates. Evidence retains dish index, name, field, matched text, allergen and confidence. Search never changes these records.
