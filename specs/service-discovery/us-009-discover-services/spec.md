# US009 Discover places, regional foods and establishments

Feature: [Service Discovery](../README.md)
Story ID: US009
Status: Active scope; application acceptance Partial. Baseline US009-AC01–AC03 and shared Explore controls verified locally; approved Provider requirements (US009-AC04–AC08) remain pending.
Delivery: estimates and revised sprint allocation pending

## User Story and Acceptance Scenarios

### US009 — Discover source-backed travel records (Priority: P1)

As a signed-in Traveler, I want to browse, filter and compare destinations, regional foods, restaurants and hotels, so that I can choose relevant options before planning my Trip.

**Independent verification:** Query a seeded record set using manual kind/region/price filters; test unavailable records, unknown information and unsupported rating data.

**Requirement mapping:** FR09 revised by current scope; FR28/BR33–BR34 apply when dietary/allergy filters are used.
**Interface:** GET /discovery/records; GET /discovery/{recordId}.

- **US009-AC01:** Given source-backed records and unavailable records, when I browse discovery, then only eligible records are shown with their kind, provenance and known update time, without Slot availability claims or treating content approval as independent evidence.
- **US009-AC02:** Given region, kind and indicative-price filters, when I apply them manually, then matching records and consistent pagination are returned without requiring an LLM.
- **US009-AC03:** Given missing price, rating, ingredient or freshness evidence, when details are displayed, then unavailable or unknown states are explicit and no value or assurance is invented.

- **US009-AC04:** Given Provider-only records with draft, pending, rejected, hidden or archived content or an unapproved parent, when I browse, filter, request natural-language results or open a direct detail, then exclude them before total/pagination calculation and return 404 for ineligible details.
- **US009-AC05:** Given an approved visible current listing under an approved Provider, when I read its public record, then show the address, category-specific prices and restaurant menu, optional photos, Provider provenance and freshness without exposing private profile fields or claiming verified allergy safety.
- **US009-AC06:** Given a previously published Provider listing changes or is archived, when I return to discovery, then withhold ineligible content while retaining historical Activity and expense data unchanged.
- **US009-AC07:** Given an eligible Goong place with a confirmed link to an approved, visible and current Provider listing, when I search, filter or open the place, then return one record under its existing ID, prefer the supplied public Provider fields, and use Goong for fields the Provider did not supply. Filters and result counts reflect the effective record.
- **US009-AC08:** Given an eligible Goong place and a Provider listing with an unconfirmed link or withdrawn publication eligibility, when I browse or open the place, then show the Goong fields under the existing ID without exposing any ineligible Provider values or breaking historical Activity or review references.

## Data and Interfaces

Read [the data model](../data-model.md), [contract](../contracts/openapi.json) and
[current scope](../../_shared/business/scope-update.md). Indicative prices are not
offers or guarantees of current external availability. Allergy exclusions must
follow BR33; unknown evidence is not a verified-safe match.

## Dependencies

Discovery and external-contact records share a source-backed data model with
[US019/US020](../../discovery-and-external-contact/README.md). Provider-origin entries additionally follow [US026](../../admin-moderation/us-026-approve-moderate-listings/spec.md); source-curated entries remain available without Provider accounts. Slot inventory and internal Bookings are not dependencies.

## Success Criteria

Record the actual outcome of each US009 scenario. US009-AC01–AC03 and shared
Explore controls have passed local verification. US009-AC04–AC08 remain pending,
so application acceptance remains Partial. No estimate has been approved.

Catalog source, ownership, freshness policy and any rating display redesign
remain open decisions.

## Shared natural-language search controls

The manual Explore controls and active results list are shared with [US019](../../discovery-and-external-contact/us-019-natural-language-discovery/spec.md). AI interpretation populates these controls; user edits and manual search use the same current filter values, eligibility rules and source disclosures. Destinations retains its existing interface. Verify the integrated transitions before recording application acceptance.

## Self-collected restaurant photos (issue #119)

- **US009-AC18:** Given an eligible self-collected restaurant, when a Traveler opens its Explore card and Detail, then both show the corresponding local JPEG or a neutral fallback. Neither view uses embedded data, temporary image links or a different venue's photo.

The cleaned dataset retains all 20 source photos. Seed only the 17 restaurants with a checked venue or address location. A building or street address does not establish a Goong venue identity.
