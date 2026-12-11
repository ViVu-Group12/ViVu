# Discovery Data Model

US020 uses the shared `discovery_records` catalog. Contact reads return nullable
validated HTTP(S) website and normalized telephone values with source evidence;
they create no reservation or contact-tracking record. See the
[catalog implementation policy](../_shared/design/discovery-catalog.md).

See [current data and architecture direction](../_shared/business/scope-update.md).

DiscoveryRecord: id, kind, name, region, optional indicative price, source, updatedAt, optional websiteUrl and phone. Food evidence: ingredients, allergens, ingredientKnowledge and crossContactKnowledge. Knowledge states distinguish known, unknown and conflicting evidence. No Provider, Slot or Booking entity.
