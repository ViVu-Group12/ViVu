# US009 Requirements Review

Execution status: Partial. See [local acceptance evidence](../../acceptance-evidence.md) for baseline AC01–AC03 results. Approved Provider AC04–AC08 and shared US019 transitions remain pending. This checklist does not certify the full approved scope.

- [ ] Actor, goal, benefit and priority are clear in [spec.md](../spec.md).
- [ ] All US009-AC scenarios are independently verifiable and include failure paths.
- [ ] [Tasks](../tasks.md) reference only US009, with actual execution evidence when complete.
- [ ] Data, API, authorization and transaction behavior match the shared feature rules.
- [ ] Open decisions and delivery estimates are not reported as approved.

- [ ] US009-AC04 through US009-AC06 enforce current eligibility after Provider/Admin changes without private proof exposure or stale public results.
- [ ] US009-AC07 and US009-AC08 verify one stable record, precedence only for confirmed eligible links, and Goong fallback.

## Self-collected restaurant photos (issue #119)

- [x] US009-AC18 preserves venue identity and provenance, rejects embedded images and handles missing assets.
