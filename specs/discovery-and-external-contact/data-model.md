# Discovery Data Model

See [current data and architecture direction](../_shared/business/scope-update.md).

DiscoveryRecord: id, kind, name, region, optional indicative price, source, updatedAt, optional websiteUrl and phone. Food evidence: ingredients, allergens, ingredientKnowledge and crossContactKnowledge. Knowledge states distinguish known, unknown and conflicting evidence. Provider-origin records follow [Provider publication eligibility](../provider-management/data-model.md); no Slot or Booking entity is introduced.
