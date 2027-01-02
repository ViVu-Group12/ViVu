# US019 Technical Plan

Implement only the [story](spec.md) and [current scope](../../_shared/business/scope-update.md).

Validate LLM structured filters, retrieve source-backed records, enforce allergen exclusions deterministically, display unknown evidence and provide manual fallback. Do not persist allergy preferences implicitly.

1. Implement a bounded interpretation request with distinct cuisine and search regions, editable filters, deterministic clarification and an independent manual request.
2. Resolve public questions through source results, then retrieve and group eligible places by travel interest. Keep the source of facts separate from map candidates. Use a small curated starter catalog while the shared catalog from issue #33 is pending.
3. Return typed blocks for results, source excerpts, questions and notices. React owns place selection and map state. A user can use a confirmed area in the existing Trip form through a local UI action.
4. Check the original allergy and failure cases, context-sensitive clarification, provider validation and the map/planner hand-off.
5. Keep one mounted assistant per traveler and trip. Treat Recommended and Itinerary as one section for visibility. Minimize on section changes without aborting requests or clearing drafts. Preserve explicit exclusion decisions when retrying a failed follow-up.

See the [feature implementation](../implementation.md), [research notes](../research.md) and [local setup](../../../IMPLEMENTATION.md). Provider keys, data coverage, terms, production budgets and retention remain deployment decisions.

Require server-side session validation before interpretation, clarification, knowledge lookup and manual fallback. Keep request limiting in addition to authentication. Verify anonymous denial and expired-session recovery before recording application acceptance.

Share filter state and result presentation with US009. Validate interpreted filters before applying them, retain explicit constraints, and discard superseded responses. Use the shared eligibility and source rules for AI and manual retrieval. Record the transition scenarios in the story spec on an identified build.
