# US009 Discover places, regional foods and establishments

Feature: [Service Discovery](../README.md)
Story ID: US009
Status: Active scope; application acceptance Partial. Baseline US009-AC01–AC03 Local Pass; approved Provider and shared-search requirements remain pending.
Delivery: estimates and revised sprint allocation pending

## User Story and Acceptance Scenarios

### US009 — Discover source-backed travel records (Priority: P1)

As a signed-in Traveler, I want to browse, filter and compare destinations, regional foods, restaurants and hotels, so that I can choose relevant options before planning my Trip.

**Independent verification:** Query a seeded record set using manual kind/region/price filters; test unavailable records, unknown information and unsupported rating data.

**Requirement mapping:** FR09 revised by current scope; FR28/BR33–BR34 apply when dietary/allergy filters are used.
**Interface:** GET /discovery/records; GET /discovery/{recordId}.

- **US009-AC01:** Given source-backed records and unavailable records, when I browse discovery, then only eligible records are shown with their kind, provenance and known update time, without Provider publication or Slot availability claims.
- **US009-AC02:** Given region, kind and indicative-price filters, when I apply them manually, then matching records and consistent pagination are returned without requiring an LLM.
- **US009-AC03:** Given missing price, rating, ingredient or freshness evidence, when details are displayed, then unavailable or unknown states are explicit and no value or assurance is invented.

## Data and Interfaces

Read [the data model](../data-model.md), [contract](../contracts/openapi.json) and
[current scope](../../_shared/business/scope-update.md). Indicative prices are not
offers or guarantees of current external availability. Allergy exclusions must
follow BR33; unknown evidence is not a verified-safe match.

## Dependencies

Discovery and external-contact records share a source-backed data model with
[US019/US020](../../discovery-and-external-contact/README.md). Provider accounts,
Slot inventory and internal Bookings are not dependencies.

## Success Criteria

Full acceptance requires recorded actual outcomes for every approved US009 scenario. Catalog source, ownership,
freshness policy and any rating display redesign remain open decisions. No
full-story completion or approved estimate is claimed. Local baseline results and the outstanding approved scope are recorded in [acceptance evidence](../acceptance-evidence.md). The approved spec kit in PR #71 remains a separate change; its US009-AC04–AC08 and shared US019 transitions are not implemented or accepted by this increment.
