# US009 Requirements Review

Execution status: Partial. See [local acceptance evidence](../../acceptance-evidence.md) for baseline AC01–AC03 results. Approved Provider AC04–AC08 and shared US019 transitions remain pending. Issue #118 scenarios AC09–AC17 passed local fixture checks. This checklist does not certify the full approved scope.

- [ ] Actor, goal, benefit and priority are clear in [spec.md](../spec.md).
- [ ] All US009-AC scenarios are independently verifiable and include failure paths.
- [ ] [Tasks](../tasks.md) reference only US009, with actual execution evidence when complete.
- [ ] Data, API, authorization and transaction behavior match the shared feature rules.
- [ ] Open decisions and delivery estimates are not reported as approved.

- [ ] US009-AC04 through US009-AC06 enforce current eligibility after Provider/Admin changes without private proof exposure or stale public results.
- [ ] US009-AC07 and US009-AC08 verify one stable record, precedence only for confirmed eligible links, and Goong fallback.

## Unified Explore search (issue #118)

- [x] US009-AC09 and US009-AC10 define one globally translated search field and the exact normalized public fields, including eligible menu items.
- [x] US009-AC11 and US009-AC12 keep catalog pagination independent and remove copies only through confirmed stable IDs across all pages.
- [x] US009-AC13 and US009-AC14 distinguish filtered, unmapped and failed resolution without disclosing ineligible Provider content.
- [x] US009-AC15 and US009-AC16 define the complete shared Detail view, live reviews only by catalog UUID, and explicit unknown states for Goong-only places.
- [x] US009-AC17 keeps map selection synchronized and requires user confirmation before any Trip change.
- [x] The [contract](../../contracts/openapi.json) and [data model](../../data-model.md) agree on resolution outcomes, limits and public fields.
- [x] The isolated issue #119 dataset check is recorded separately from the pending issue #100 integration and photo publication approval.

## Self-collected restaurant photos (issue #119)

- [x] US009-AC18 preserves venue identity and provenance, rejects embedded images and handles missing assets.
