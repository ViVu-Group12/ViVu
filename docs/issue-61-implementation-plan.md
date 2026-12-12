# Issue 61 implementation plan

1. Use the US026 and US027 contract in PR #51. Reuse session principal and request-origin policy. Limit this issue to hide and restore.
2. Validate action, reason and expected version. In one transaction lock the profile before a listing, or lock the review. Re-evaluate current approval and publication eligibility, update the version, advance affected public eligibility, and append actor, time and state to the audit trail. Roll back on any failure.
3. Share the `decision_audit` table and `ModerationPersistence.recordAudit` with issue 60. Apply the listing publication predicate to discovery details, counts, manual search and natural-language retrieval. Preserve historical references.
4. Share the `review_set_versions` table with issues 55 and 56. Update visibility independently of review publication state. Recompute aggregates from current eligible reviews and recheck the review-set version before serving cached or in-flight summaries.
5. Verify unauthenticated and non-Admin denial, CSRF, invalid input and stale/concurrent decisions. Exercise audit and invalidation rollback against PostgreSQL. Cover hidden/unapproved/archived listings, rating changes from two to one to zero, and restore eligibility.

## HTTP contract

The [Admin OpenAPI contract](../specs/admin-moderation/contracts/openapi.json) defines response schemas and status codes.

| Method and path | Input |
| --- | --- |
| `GET /api/v1/admin/services` | Optional `page`, `pageSize` and listing `status` |
| `GET /api/v1/admin/reviews` | Optional `page`, `pageSize` and visibility `status` |
| `POST /api/v1/admin/services/{serviceId}/moderation` | `action`, `expectedVersion`, `reason` |
| `POST /api/v1/admin/reviews/{reviewId}/moderation` | `action`, `expectedVersion`, `reason` |

Queue responses supply `items`, `page` and `total`. Use the selected item's `version` for a decision and include `X-ViVu-Request: 1` on cookie-authenticated same-origin writes. After a 409, reload the queue and let the Admin review the current item before resubmitting. The decision response includes the new version and the audit entry. Admin queue responses omit private review evidence. The API defaults to page 1 and 20 results per page.

## Backend integration

Register `ModerationModule.register({ listing, review, imports })` in the application as the production domain adapters land. Each store supplies `list`, `lock` and `apply` using the provided PostgreSQL client. The queue uses a read-only repeatable-read transaction. The write service commits the domain transition, advances `review_set_versions` for the affected record when available, and writes an audit entry in one transaction.

- Issues 59 and 60 supply the listing adapter. Lock the profile first and then the listing, verify the parent relationship, and derive eligibility from the current publication approval and archive state. The public predicate also requires visible moderation. Keep that predicate shared by manual search, natural-language retrieval and detail reads.
- Issue 55 supplies the review adapter. PR #66 already proposes `lockForModeration` and `applyModerationVisibility`; adapt their discovery record field to `recordId` and implement the paginated queue. Persist publication and moderation visibility independently. Use one audited moderation entry point, and restrict private attachments to authors or separately authorized evidence reviewers.
- The summary reader in issue 56 can join `review_set_versions` in the same read snapshot as discovery eligibility and public review text. Treat a missing version as zero and read PostgreSQL bigint values as strings in JavaScript. Bump the version in the same transaction for changes that affect public review evidence. Recheck the version at response time and validate ratings, original reviews and citation sets after hide and restore.

Issue 55 remains in open PR #66. Issue 60 has no open implementation PR. The application registration and end-to-end verification against their production adapters are pending. The PostgreSQL HTTP tests use fixture domain adapters with the real moderation migration, audit and version updates. If the review migration lands first, regenerate the moderation migration against the updated Drizzle journal before release.
