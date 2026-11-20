# Shared Chat Comparison and Local Review

## Sources and Precedence

Reference: [shared discussion](https://chatgpt.com/s/cx_6b00a60c0c64819180c8919be3f1d54e),
read from its visible shared-chat content. It is a snapshot ending at the old
empty-folder lock explanation. It contains the earlier Provider/simulated-booking
baseline, manual-first correction, story-folder agreement and no-push instruction.

The pre-existing [21 November scope amendment](../business/scope-update.md) is
newer and explicitly overrides the old baseline. Its new discovery/contact and
review-summary decisions were already in the working tree before this review;
they are not claimed to originate from the shared link and are not rolled back.

## Differences and Actions

| Area | Shared snapshot / previous state | Review action |
|---|---|---|
| Story folders | Feature then one us-xxx story; numbering examples vary | Keep agreed hierarchy and stable global IDs; indexes enumerate actual stories. |
| Git actions | User says do not push; branch naming unresolved | No branch rename, commit, merge, push or cloud update. |
| Planning | User chooses places; LLM orders selected Activities only | Preserve US007/FR26–FR27 and no autonomous Trip generation. |
| Provider/booking | Older snapshot includes Provider, inventory and simulated checkout | Newer scope withdraws US008/US010–US012; active registration/contracts no longer expose those operations. |
| Public account | Old account story/schema permits Provider | Restrict public registration to Traveler; reject role injection; add Provider-rejection scenario. |
| Discovery | US009 still depends on published Provider Services/Slots | Revise to manual source-backed destination/food/establishment records; keep US019 interpretation separate. |
| External actions | Old source had internal reservations; later prose mentions links/tracking | Preserve newer US020: website/call only; no reservation or tracking model is added. |
| Reviews | Old US017/US018 use completed Booking | Mark blocked, expose no active booking-review paths; do not invent authoring eligibility. |
| Summaries | Added later in current working tree | Preserve all US021 scenarios, including positives in negative reviews and negatives in positive reviews with source evidence. |
| Counts | Old 8 features/18 stories; later validator counted all records equally | Inventory separates 15 active, 4 withdrawn, 2 blocked across 21 stable IDs. Historical scenarios are not current release gates. |
| Contracts | Legacy schemas/paths remain despite scope banners; new contracts lack bodies | Quarantine historical contracts, prune unused active schemas, add draft request/response shapes for discovery/contact/summary. |
| Main documents | Current-scope banners precede contradictory old bodies | Rewrite active overview/business/requirements/design/test baseline and retain previous versions as archived reference. |
| Diagrams | Old Provider/Booking figures still look current | Add current Mermaid actor/domain/sequence/ERD designs; retain old figures as historical and label unresolved persistence details. |
| Estimates | Original 146 SP and old sprints shown as if current | Mark original delivery baseline historical; revised estimates remain pending. |
| Validation | Structure/links pass despite scope contradictions | Add status-aware inventory and active-contract scope checks; report active vs historical counts. |

## Review These Decisions

- [ ] Confirm current-scope precedence instead of reverting to the older shared snapshot.
- [ ] Review the revised US001/US004/US009 wording and Provider-role rejection scenario.
- [ ] Review the proposed discovery/contact/summary payload shapes; these do not approve vendors or data ingestion.
- [ ] Confirm withdrawn and blocked story disposition. Review authoring/rating remains unresolved.
- [ ] Decide data/curation ownership, freshness, allergy vocabulary/unknown handling,
  query retention, review-source authorization/moderation and summary thresholds.
- [ ] Supply the revised branch naming convention and separately authorize any future Git/cloud update.
- [ ] Re-estimate active work; do not reuse removed Booking story points by assumption.

## Verification and Limits

Local checks passed: 147 current Markdown files, 21 stable story records and 98
total scenarios, of which 73 belong to the 15 active stories. The four withdrawn
and two blocked stories are reported separately. Validator self-checks reject a
removed booking path, a Provider role enum in an active contract, and live paths
on an inactive contract. These checks do not establish application behavior.

Documentation structure, local links, story/task references, schema references and
active-scope contract exclusions are checked locally. Application acceptance tests
are Not Run. No deployed app, accuracy score, load result, data-source authorization
or complete review-authoring design is claimed. Historical PNGs and old contracts
remain reference-only. Google Docs/GitHub have not been synchronized by this task.


## Subsequent user clarification

This report is a historical snapshot. The later 21 November 2026 evidence requirement reactivates US017–US018: reviews require a receipt/invoice or photo, without an internal booking. Current inventory has 17 active and 4 withdrawn stories; review-rating is active. Earlier blocked classifications and audit manifest hashes describe the pre-clarification state. See [current scope](../business/scope-update.md).
