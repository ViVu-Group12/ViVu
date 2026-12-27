# Issue 61 implementation plan

1. Use the US026 and US027 contract on main. Reuse session principal and request-origin policy. Limit this issue to hide and restore.
2. Validate action, reason and expected version. In one transaction lock the profile before a listing, or lock the review. Re-evaluate current approval and publication eligibility, update the version, advance affected public eligibility, and append actor, time and state to the audit trail. Roll back on any failure.
3. Use a single pre-update version convention for approval and moderation audits. Apply the listing publication predicate to discovery details, counts, manual search and natural-language retrieval. Preserve historical references.
4. Share the `review_set_versions` table with issues 55 and 56. Update visibility independently of review publication state. Recompute aggregates from current eligible reviews and recheck the review-set version before serving cached or in-flight summaries.
5. Verify unauthenticated and non-Admin denial, CSRF, invalid input and stale/concurrent decisions. Exercise audit and invalidation rollback against PostgreSQL. Cover hidden/unapproved/archived listings, rating changes from two to one to zero, and restore eligibility.

## HTTP contract

The [Admin OpenAPI contract](../specs/admin-moderation/contracts/openapi.json) defines response schemas and status codes.

| Method and path | Input |
| --- | --- |
| `GET /api/admin/services` | Optional `page`, `pageSize` listing `status` and `visibility` |
| `GET /api/admin/reviews` | Optional `page`, `pageSize` and visibility `status` |
| `POST /api/admin/services/{serviceId}/moderation` | `action`, `expectedVersion`, `reason` |
| `POST /api/admin/reviews/{reviewId}/moderation` | `action`, `expectedVersion`, `reason` |

Queue responses supply `items`, `page` and `total`. Use the selected item's `version` for a decision and include `X-ViVu-Request: 1` on cookie-authenticated same-origin writes. After a 409, reload the queue and let the Admin review the current item before resubmitting. The decision response includes the new version and the audit entry. Admin queue responses omit private review evidence. The API defaults to page 1 and 20 results per page.

## Backend integration

AppModule mounts the PostgreSQL stores through ModerationModule. Anonymous requests return 401 and non-Admins receive 403. Until the provider or review tables are installed, the affected queue and valid target operations return 503. The other domain stays usable. The embedded frontend is ready for the shared Admin shell in PR #75. This PR does not add a second navigation entry.

- PRs #78 and #75 supply provider_profiles and service_listings. The queue excludes drafts and returns providerProfileStatus. A decision locks the profile, listing and linked catalog row in order and checks current ownership, approval, visibility and version. A provider-owned row changes eligibility with its listing. Independent catalog records retain their eligibility. PR #78 must filter the provider overlay before counting and paging. Approval should preserve the independent source fields so that hiding an overlay cannot expose stale provider data.
- PR #72 uses publication_state and evidence_version. Only PUBLISHED reviews can be hidden. HIDDEN is reversible only with a matching HIDE audit at the immediately preceding version. The audit keeps evidence of prior publication independently of the current visibility. A rejected, removed, edited or otherwise unproven submission cannot be published by Restore. A future independent visibility column must use the same eligibility predicate across all readers. No attachment or author fields enter the queue.
- Public counts and means use the PUBLISHED rows. Changes advance review_set_versions and append decision_audit in the same transaction. PR #67 reads these counters in its catalog snapshot and rechecks before returning cached or in-flight summaries.

## Merge order and verification

Migration 0004_content_moderation follows 0003_discovery_catalog. It includes the actor foreign key with restricted deletion. Both this store and the approval writer in PR #75 record the target version before mutation. Keep one decision_audit definition and one GET /api/admin/services handler when integrating #75. If another migration lands first, regenerate the pending migration and metadata against the merged journal. Do not deploy both standalone migration histories sequentially.

Run npm test -w @vivu/api -- moderation with an isolated TEST_DATABASE_URL. The HTTP suite uses live sessions and the production adapters against the consumed upstream columns. Separate orchestration tests exercise transaction failures. The shared shell, provider submission and review submission remain in their owning PRs.
