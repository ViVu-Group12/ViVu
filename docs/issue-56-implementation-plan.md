# Issue 56 implementation plan

1. Reuse the public review reader from issue 55. Read text, dates and versions in one consistent snapshot. Keep private evidence out of the query and model input. Derive the cache key from the current eligible snapshot and use the persisted review-set version when available.
2. Add bounded, evidence-linked generation and strict response validation. Retain consequential minority strengths and concerns, contradictory reports and full original context. Return explicit empty and unavailable states. Recheck evidence after generation and on cached reads.
3. Register the summary endpoint and render evidence alongside public reviews when the issue 55 reader and live discovery detail land. The endpoint uses the US021 contract and stays read-only. The model is opt-in and receives only public review IDs and text.
4. Exercise exact citations, mixed sentiment, stale generation, duplicate input, coverage, model failure and unknown or hidden records. Exercise moderation invalidation again after issue 61 is integrated.

## Integration status

The branch starts from main at 98e3d5a. Review storage and the discovery review UI are in open PR #66. Its proposed summary reader omits review dates and reads the version and text with separate statements. The production adapter needs a consistent snapshot with dates and the current publication predicate. PR #51 contains the additional moderation acceptance scenarios US021-AC15 through US021-AC17.

The model response uses exact review text selected by the model. The server assembles attribution and evidence from the source snapshot. The model and sampling configuration need live acceptance evaluation for recall, latency and cost.
