# Provider Management Data Model

Draft extension for FR31-FR33 and US022-US024. Authority: [scope](../_shared/business/scope-update.md). These are design constraints, not executed migrations.

| Record | Fields and invariants |
|---|---|
| ProviderProfile | id; unique ownerUserId from session; businessName, address, contactEmail, optional validated websiteUrl/phone; status DRAFT/PENDING/APPROVED/REJECTED; version >=1; updatedAt. At least one usable external contact is required for submission. |
| ServiceListing | id; providerProfileId; stable unique discoveryRecordId after first approval; kind RESTAURANT/HOTEL; name, region, address, description, external websiteUrl/phone; status DRAFT/PENDING/APPROVED/REJECTED/ARCHIVED; visibility VISIBLE/HIDDEN; version >=1. |
| DecisionAudit | Append-only actorUserId, targetType/targetId, targetVersion, action, reason, decidedAt, previous/resulting state. Required for every Admin decision. See [Admin model](../admin-moderation/data-model.md). |

## Profile and listing content

The Provider profile shows its required business address and optional photo links. Its service section reads each listing's address, pricing, restaurant menu and optional photos. Keep these service details on the listing so different locations can publish their own menus and prices. Public views include only eligible listings.

- Restaurants require at least one menu item at submission. Each item has a nonblank name and a nonnegative integer `priceVnd`. A draft may have an empty menu.
- Hotels require a nonnegative integer `indicativeNightlyPriceVnd` at submission. Display it as VND per night with an indicative price label. Hotels do not use restaurant menu items.
- Photo links are optional on profiles and listings. The draft contract uses HTTPS URLs that the browser can display without server-side fetching. Missing photos do not block submission. Image upload and hosting are separate design decisions.
- Address, menu, price and photo changes follow the same version and reapproval rules as other content edits. Public details show only approved and visible current content.

## State transitions

Profile creation yields DRAFT. Owner submits a valid current draft to PENDING. Admin approves/rejects only PENDING. Owner correction of rejected/pending/approved content increments version and returns DRAFT; changing an approved profile withholds its listings until reapproval. Saving an unchanged payload need not change state. Submit of the same already-PENDING version returns its existing status, without adding a queue item.

Listing creation yields DRAFT/VISIBLE. Owner submission yields PENDING. Admin approval requires an APPROVED parent. Rejection requires a reason. Owner edits reset content approval to DRAFT while preserving moderation visibility. Owner archive is terminal in this scope and withdraws public eligibility. Admin hide/restore changes visibility only and cannot approve content or reverse archive; restore requires current parent/listing approval. Every accepted mutation increments version. Archived content and rejected historical versions cannot be made current by restore.

## Authorization and consistency

An authenticated Traveler may own one application before role grant. Approved applicants receive PROVIDER server-side in the approval transaction; Admin is never self-selectable or granted by this workflow. Provider retains ordinary authenticated Traveler capabilities. Existing Admin role is never downgraded by application processing. Owned draft/status endpoints use session ownership, so applicants retain dashboard access after edits and rejections. Account role alone never publishes content. Trip permissions remain independent and Admin/Provider grants no private Trip access.

Lock parent profile before listing, then relevant publication/version records in a consistent order. Validate expectedVersion and state under lock. Commit state, Provider grant if applicable, discovery eligibility/version and audit together or roll back. Nonowner private resources return 404. Public detail returns 404 for ineligible records with no eligible base source. When a confirmed Goong link exists, withhold ineligible listing fields and retain the eligible curated record. List/count/pagination and natural-language retrieval use the same eligibility and precedence logic. Retain stable historical Activity/review references when records are withdrawn. Never mutate itineraries or expenses through catalog changes.

Provider-origin records carry declared provenance (PROVIDER_SUBMITTED), listing identity and update time. Approval does not validate allergy safety, a visit, purchase or availability. Provider edits cannot fabricate ingredient or independent-source evidence. A listing linked to an existing Goong place uses that record's stable discoveryRecordId. Link confirmation is part of publication and cannot rely on a name or address match alone. Curated records remain discoverable independently of Provider accounts. See [discovery model](../service-discovery/data-model.md) and [API](contracts/openapi.json).

## Address lookup and Provider confirmation

Treat address matching as a candidate lookup. Show Goong name, address and map location and ask the listing owner to confirm a specific place or choose that none is the same establishment. Store the selected stable Goong place ID or the explicit new-place choice with the current listing version. Clear this decision when the address changes. A failed lookup remains unresolved and offers retry.

Publication approval applies the confirmed link and public field precedence. Keep the Goong source record and stable discovery identity. Prefer approved supplied Provider fields and fall back to Goong for missing fields. If the listing loses public eligibility, restore the eligible base view. A rejected candidate remains unchanged; a new-place choice creates an independent discovery record on approval. All choices remain owner-scoped and versioned, with publication and audit committed atomically.
