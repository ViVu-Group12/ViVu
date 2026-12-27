# Review and Rating Acceptance Evidence (US017–US018)

Date: 2026-12-27
Branch: `feat--implement-optional-reviews-and-public-ratings--#55` (merged with `ViVu-Group12/ViVu` `main` `fd3725a`)
Build fingerprint (`python3 tools/identify_build.py`): `e32d759aa08f851f42aa92d4183f9c8404b534e958a12548ddb8d74abcde5e26`

## Schema Notes

- Migration `0007_reviews_and_attachments.sql` sits cleanly on top of `main`'s locked `0000`–`0006` migrations (**20 tables**, **8 Drizzle journal entries**).
- Idempotency uses `reviews.submission_key` + `reviews.payload_hash` with partial unique index `reviews_author_submission_key_idx` and `pg_advisory_xact_lock` (rather than a separate `review_submission_keys` table).
- `review_attachments` enforces `CONSTRAINT "review_attachments_public_photo_check" CHECK (not is_public or kind = 'PHOTO')` at the PostgreSQL layer in addition to API validation (`400 PUBLIC_ATTACHMENT_NOT_ALLOWED`).

## Implemented Endpoints

- `POST /api/discovery/:recordId/review-evidence` — authenticated, rate-limited (`ReviewsRequestGuard`: 10/min per account, 30/min per IP) multipart upload (`FileInterceptor` via `@nestjs/platform-express`, 5 MiB limit). Accepts verified `PHOTO` (`image/jpeg`, `image/png`, `image/webp`) and `RECEIPT` (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) files.
- `GET /api/discovery/:recordId/review-evidence/:evidenceId` — owner-only private download (`no-store`, `nosniff`, `Content-Security-Policy: default-src 'none'`). Returns `404` to non-owners including `ADMIN` pending OP20, and `404` on missing storage file (`ENOENT`).
- `POST /api/discovery/:recordId/reviews` — authenticated, rate-limited (`ReviewsRequestGuard`: 10/min per account, 30/min per IP) review submission with `Idempotency-Key`, optional `evidenceIds`, and optional `publicEvidenceIds` (`PHOTO` images only; `RECEIPT`/PDF rejected with `400 PUBLIC_ATTACHMENT_NOT_ALLOWED`).
- `GET /api/discovery/:recordId/reviews` — public review list, count, and average rating for `PUBLISHED` reviews, including optional author-consented public `PHOTO` references only.
- `GET /api/discovery/:recordId/reviews/:reviewId/attachments/:attachmentId` — serves author-consented public `PHOTO` images while the parent review is `PUBLISHED` (`404` for receipts, PDFs, unconsented photos, or hidden/removed reviews).

Note: Admin hide/restore moderation is owned exclusively by PR #68's `ModerationModule` (`POST /api/admin/reviews/:reviewId/moderation`); duplicate moderation helpers have been removed from `ReviewsService`. AI review summaries are owned exclusively by PR #67's `ReviewSummaryModule` (`GET /api/v1/discovery/:recordId/review-summary`); the duplicate summary card and wrong `/discovery/:recordId/review-summary` helper have been removed from `DiscoveryReviewsSection` and `apps/web/src/reviews/api.ts`. `CatalogReviews` (`ExploreDiscoveryPanel.tsx`) now renders `DiscoveryReviewsSection` (`autoLoad={false}`) alongside `ReviewSummaryPanel` for real PostgreSQL `discovery_records`.

## Verification Status

- Documentation validation (`python tools/validate_docs.py`): **PASS** (158 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 JSON API contracts).
- Monorepo typecheck (`npm run typecheck`): **PASS**.
- Monorepo lint (`npm run lint`): **PASS** (0 errors, 2 pre-existing warnings in `VietnamMap.tsx` and `maps-review/main.tsx`).
- Production build (`npm run build -w @vivu/api` & `@vivu/web`): **PASS** (0 CSS syntax warnings).
- Web unit tests (`npm test -w @vivu/web`): **PASS** (15/15 files, 89/89 tests after fixing `ReviewSummaryPanel.spec.tsx` with `autoLoad={false}`).
- API HTTP boundary tests (`npm test -w @vivu/api -- reviews-http`): **PASS** (9/9 tests, including `429` rate limiting, `413` >5 MiB `FileInterceptor` upload, and `404` on `ENOENT`).
- API PostgreSQL integration tests (`apps/api/test/reviews.spec.ts`, including cross-PR review → summary → admin `HIDE` test): **Not Run** in this sandbox (no PostgreSQL instance reachable at `127.0.0.1:55432`). Run locally against Compose PostgreSQL after `npm run db:migrate` to confirm full database acceptance before merging to `main`.

## Open Points

- OP08 (file limits, retention, orphan cleanup, repeat-visit rules) — remains open.
- OP19 (moderation reasons/appeals and initial review publication policy) — remains open.
- OP20 (Admin provisioning, audit retention, and explicit private-evidence reviewer grants) — remains open; `ADMIN` has no implicit private attachment access.
