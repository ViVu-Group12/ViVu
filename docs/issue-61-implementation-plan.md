# Issue 61 implementation plan

1. Use the US026 and US027 contract in PR #51. Reuse session principal and request-origin policy. Limit this issue to hide and restore.
2. Validate action, reason and expected version. In one transaction lock the profile before a listing, or lock the review. Re-evaluate current approval and publication eligibility, update the version, advance affected public eligibility, and append actor, time and state to the audit trail. Roll back on any failure.
3. Integrate listing storage and approval audit from issue 60. Apply the same publication predicate to discovery details, counts, manual search and natural-language retrieval. Preserve historical references.
4. Integrate review visibility with issue 55 and summary snapshots with issue 56. Recompute aggregates from current eligible reviews. Reject stale cached and in-flight summaries. Review moderation responses and queues omit private evidence.
5. Verify unauthenticated and non-Admin denial, CSRF, invalid input and stale/concurrent decisions. Exercise audit and invalidation rollback against PostgreSQL. Cover hidden/unapproved/archived listings, rating changes from two to one to zero, and restore eligibility.

## Integration status

The US026 and US027 reference specifications landed in PR #51. Issue 60 has no open implementation PR. Issue 55 is in open PR #66. Its proposed review mutations use separate hide/restore routes without the issue 61 version and audit checks. Integrate them into a single moderated write path and apply the private attachment policy before enabling either route.

The Admin account menu opens the moderation screen at `/admin/moderation`. It reads real service and review queues, submits hide and restore decisions, and retains the reason when reloading a stale queue. UI tests use simulated API responses. Production use depends on the live queues and moderation stores.
