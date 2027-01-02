# US009 Discover places, regional foods and establishments

Feature: [Service Discovery](../README.md)
Story ID: US009
Status: Active scope; application acceptance Partial. Baseline US009-AC01–AC03 and shared Explore controls verified locally; approved Provider requirements (US009-AC04–AC08) remain pending. Unified Explore search (US009-AC09–AC17, issue #118) passed local fixture checks.
Delivery: estimates and revised sprint allocation pending

## User Story and Acceptance Scenarios

### US009 — Discover source-backed travel records (Priority: P1)

As a signed-in Traveler, I want to browse, filter and compare destinations, regional foods, restaurants and hotels, so that I can choose relevant options before planning my Trip.

**Independent verification:** Query a seeded record set using manual kind/region/price filters; test unavailable records, unknown information and unsupported rating data.

**Requirement mapping:** FR09 revised by current scope; FR28/BR33–BR34 apply when dietary/allergy filters are used.
**Interface:** GET /discovery/records; GET /discovery/{recordId}. Issue #118 also uses the catalog-resolution operation defined in the [contract](../contracts/openapi.json), the existing Goong place search/detail API and the US018 review read.

- **US009-AC01:** Given source-backed records and unavailable records, when I browse discovery, then only eligible records are shown with their kind, provenance and known update time, without Slot availability claims or treating content approval as independent evidence.
- **US009-AC02:** Given region, kind and indicative-price filters, when I apply them manually, then matching records and consistent pagination are returned without requiring an LLM.
- **US009-AC03:** Given missing price, rating, ingredient or freshness evidence, when details are displayed, then unavailable or unknown states are explicit and no value or assurance is invented.

- **US009-AC04:** Given Provider-only records with draft, pending, rejected, hidden or archived content or an unapproved parent, when I browse, filter, request natural-language results or open a direct detail, then exclude them before total/pagination calculation and return 404 for ineligible details.
- **US009-AC05:** Given an approved visible current listing under an approved Provider, when I read its public record, then show the address, category-specific prices and restaurant menu, optional photos, Provider provenance and freshness without exposing private profile fields or claiming verified allergy safety.
- **US009-AC06:** Given a previously published Provider listing changes or is archived, when I return to discovery, then withhold ineligible content while retaining historical Activity and expense data unchanged.
- **US009-AC07:** Given an eligible Goong place with a confirmed link to an approved, visible and current Provider listing, when I search, filter or open the place, then return one record under its existing ID, prefer the supplied public Provider fields, and use Goong for fields the Provider did not supply. Filters and result counts reflect the effective record.
- **US009-AC08:** Given an eligible Goong place and a Provider listing with an unconfirmed link or withdrawn publication eligibility, when I browse or open the place, then show the Goong fields under the existing ID without exposing any ineligible Provider values or breaking historical Activity or review references.

- **US009-AC09:** Given Explore is open in either global language, when I search or change the global language, then I use exactly one place search field with no separate Map search switch or Explore-only language toggle, all Explore labels and states follow the global language, and my query, filters, results and selected place are retained.
- **US009-AC10:** Given eligible records with Vietnamese names, addresses, regions, place types, categories and restaurant menu items, when I search for any of them with or without diacritics and in any letter case, including d for đ, then matching records are returned with consistent totals and pages, and draft, hidden or otherwise ineligible menu text never produces a match.
- **US009-AC11:** Given a query that Goong place search accepts, when I submit it, then catalog results appear without waiting for Goong, at most five Goong suggestions supplement them in a separate labeled group, and those suggestions do not change the catalog total, page count or page order.
- **US009-AC12:** Given a Goong suggestion whose stable place ID is confirmed for an eligible catalog record on any result page, when suggestions are resolved and I load further pages, then I see one card for that place under its catalog UUID with no second copy on a later page, while a suggestion matching only by name, address or distance remains separate.
- **US009-AC13:** Given active region, kind, price or allergen filters, when Goong suggestions are resolved, then a place known to the catalog that fails a filter is suppressed, an unmapped place appears only in a group marked as not checked against those filters, and a place mapped only to ineligible content is indistinguishable from an unmapped place.
- **US009-AC14:** Given Goong search, catalog resolution or the catalog request fails or returns after a newer search, when results are displayed, then the other available source stays usable with a retry for the failed part, unresolved Goong suggestions are withheld rather than treated as unmapped, and the outdated response changes nothing.
- **US009-AC15:** Given an eligible catalog record, when I open its card or map pin, then one Detail view shows the same toolbar, photo or neutral placeholder, facts, ingredient and cross-contact safety, menu where applicable, contact, source and live reviews read by catalog UUID, with every missing value shown as unknown.
- **US009-AC16:** Given a Goong place without a catalog record, when I open it, then the same Detail layout shows its Goong name, address and source, marks price, menu, contact, ingredients and cross-contact as unknown, states that ViVu reviews are unavailable for this place, and sends no review request or invented catalog UUID.
- **US009-AC17:** Given a catalog or Goong place with valid coordinates, when I select it on the map, then the matching card, pin and Detail stay in sync. In compact Explore, activating a result by thumbnail, title or address focuses its pin. Details opens the full view separately. Choosing Add to Trip opens an unsaved Activity draft with its name and coordinates for an active Trip, or the Trip form when no Trip is active. Neither action creates a catalog record or changes a Trip without confirmation.

## Unified Explore search rules (issue #118)

**Sources.** The catalog is the primary, paginated source. Goong suggestions supplement a manual text search and have no total or pagination of their own. A query outside the length accepted by Goong place search still searches the catalog. Results from a [US019](../../discovery-and-external-contact/us-019-natural-language-discovery/spec.md) natural-language request keep that story's retrieval, filter and source rules; this change does not add Goong suggestions to them.

**Resolution.** The server compares Goong place IDs with confirmed identities across the whole eligible catalog, not the page currently displayed. Each suggestion has one of these outcomes:

| Outcome | Display |
|---|---|
| Eligible record that satisfies the active filters | Canonical catalog card under its UUID, even if the record is on another page or its text does not match the query |
| Eligible record that fails an active filter | Suppressed; never moved to the unchecked group |
| No eligible confirmed record, including withdrawn Provider content | Goong suggestion; the response does not reveal why there is no record |
| Conflicting eligible records for one confirmed ID | That suggestion withheld; other suggestions and catalog results remain |
| Resolution failed | Goong group withheld with a retry; catalog results remain |

The catalog total counts eligible matching records only. Keep the first occurrence of each UUID. Compact Explore appends pages, while expanded Explore shows supplemental matches on the first page and omits their copies on later pages. Removing that copy does not alter the next page request. A page containing only copies must not stop further loading.

**Unknown information.** Goong does not establish price, menu, contact, rating, ingredient, allergen or cross-contact facts. While an allergen exclusion is active, the unchecked group must not imply that its places satisfy it. "No ViVu reviews available for this place" differs from an eligible catalog record with zero reviews. Regional or generic images must not be presented as photos of the establishment. Demo examples remain labeled as demo data and are never mixed into live totals or resolution.

**Detail and drafts.** Catalog contact actions follow [US020](../../discovery-and-external-contact/us-020-contact-establishment/spec.md), and live reviews follow [US018](../../review-rating/us-018-view-place-ratings/spec.md). Request Goong detail when a place is needed on the map or opened. If valid coordinates cannot be loaded, offer a retry and never substitute a region center. Trip permissions and Activity validation still apply when a draft is saved.

## Data and Interfaces

Read [the data model](../data-model.md), [contract](../contracts/openapi.json) and
[current scope](../../_shared/business/scope-update.md). Indicative prices are not
offers or guarantees of current external availability. Allergy exclusions must
follow BR33; unknown evidence is not a verified-safe match.

## Dependencies

Discovery and external-contact records share a source-backed data model with
[US019/US020](../../discovery-and-external-contact/README.md). Provider-origin entries additionally follow [US026](../../admin-moderation/us-026-approve-moderate-listings/spec.md); source-curated entries remain available without Provider accounts. Slot inventory and internal Bookings are not dependencies.

Issue #118 owns the unified search, resolution, Detail and draft hand-off behavior, tested with its own fixtures. These related items remain separate:

- Issue #119 owns catalog photos, seed content, evidence for curated-to-Goong identities and any change that permits same-origin `/catalog/` image paths. Use the matching local JPEG and indicative menu only for eligible rows with matching UUID and provider ID. Preserve approximate prices and ranges as reference text. Address-only coordinates do not confirm a Goong venue identity.
- Issue #100 evidence remains pending. PR #125 was closed without merge, so this story does not rely on its code or results.
- Issues #92 (reviews), #121 (global language) and #126 (Trip) are open. Recheck the affected scenarios after they merge.

## Success Criteria

Record the actual outcome of each US009 scenario. US009-AC01–AC03 and shared
Explore controls have passed local verification. US009-AC04–AC08 remain pending.
See [local acceptance evidence](../acceptance-evidence.md) for US009-AC09–AC17
and the limits of the fixture checks. Overall acceptance remains Partial.
No estimate has been approved.

Catalog source, ownership, freshness policy and any rating display redesign
remain open decisions.

## Shared natural-language search controls

The manual Explore controls and active results list are shared with [US019](../../discovery-and-external-contact/us-019-natural-language-discovery/spec.md). AI interpretation populates these controls; user edits and manual search use the same current filter values, eligibility rules and source disclosures. Destinations retains its existing interface. Verify the integrated transitions before recording application acceptance.

## Self-collected restaurant photos (issue #119)

- **US009-AC18:** Given an eligible self-collected restaurant, when a Traveler opens its Explore card and Detail, then both show the corresponding local JPEG or a neutral fallback. Neither view uses embedded data, temporary image links or a different venue's photo.

The cleaned dataset retains all 20 source photos. Seed only the 17 restaurants with a checked venue or address location. A building or street address does not establish a Goong venue identity.
