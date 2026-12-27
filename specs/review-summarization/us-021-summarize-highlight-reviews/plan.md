# US021 Technical Plan

1. Load permitted review records and their versions for the selected establishment; deduplicate by stable source identity and record coverage before model input.
2. Extract issue-level evidence before aggregation, including mixed-sentiment reviews in both directions. Evaluate important strengths and concerns across aspects using decision impact, specificity, evidence and explicit user needs; do not equate importance with safety or negative sentiment. Preserve important minority positives and negatives separately from popularity ranking. Process all reviews in the declared input set in batches when needed; disclose excluded input.
3. Generate source-linked overview, pros/cons and notable reports. Validate review membership, exact excerpts, dates and evidence attribution. References alone do not prove semantic faithfulness: evaluate claim support with a mixed-sentiment test set and reject unsupported output.
4. Show notable reports prominently beside the overview, with polarity-appropriate labels and original review access, coverage and generation time. Render model text safely and treat review instructions as untrusted data.
5. Cache by establishment, review-set version and summarization configuration. Invalidate on review removal/edit. Keep originals usable on model failure.

See [spec](spec.md), [model](../data-model.md) and [contract](../contracts/openapi.json). Model/vendor, moderation and performance targets remain unresolved; application tests Not Run.

Include eligible review text without proof or itinerary Activities. Keep source citations separate from optional private receipt/photo attachments; attachment presence is not a retrieval filter or authenticity signal. Verify this boundary in US021-AC07.

## Sprint 3 Provider/Admin integration

Implement US021-AC15 through US021-AC17 under BR43-BR45 and the [Admin contract](../../admin-moderation/contracts/openapi.json). Use the current publication/visibility predicate, invalidate affected derivatives in the same transaction and recheck versions before serving cached or in-flight output. Record cross-role denial, changed eligibility and rollback evidence; application results are Not Run.
