# Review and Rating Acceptance Evidence (US017–US018)

Date: 2026-12-22
Branch: `feat--implement-optional-reviews-and-public-ratings--#55` (post-merge with `VuxLaan156/ViVu` `main` `59df33f`)

## Implemented Endpoints

- `POST /api/discovery/:recordId/review-evidence` — authenticated multipart upload (`FileInterceptor` via `@nestjs/platform-express`, 5 MiB limit). Accepts verified `PHOTO` (`image/jpeg`, `image/png`, `image/webp`) and `RECEIPT` (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) files.
- `GET /api/discovery/:recordId/review-evidence/:evidenceId` — owner-only private download (`no-store`, `nosniff`, `Content-Security-Policy: default-src 'none'`). Returns `404` to non-owners including `ADMIN` pending OP20.
- `POST /api/discovery/:recordId/reviews` — authenticated review submission with `Idempotency-Key`, optional `evidenceIds`, and optional `publicEvidenceIds` (`PHOTO` images only; `RECEIPT`/PDF rejected with `400 PUBLIC_ATTACHMENT_NOT_ALLOWED`).
- `GET /api/discovery/:recordId/reviews` — public review list, count, and average rating for `PUBLISHED` reviews, including optional author-consented public `PHOTO` references only.
- `GET /api/discovery/:recordId/reviews/:reviewId/attachments/:attachmentId` — serves author-consented public `PHOTO` images while the parent review is `PUBLISHED` (`404` for receipts, PDFs, unconsented photos, or hidden/removed reviews).

Note: Admin hide/restore moderation endpoints (`POST /api/admin/reviews/{reviewId}/moderation`) belong to US027; moderation helpers exist at the service layer only in this branch. The `/review-summary` endpoint belongs to US021 and is gated off by default in `DiscoveryReviewsSection` (`summaryEnabled = false`).

## Verification Status

- Documentation validation (`python tools/validate_docs.py`): **PASS** (156 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 JSON API contracts).
- Monorepo typecheck (`npm run typecheck`): **PASS**.
- Monorepo lint (`npm run lint`): **PASS** (0 errors, 2 pre-existing warnings in `VietnamMap.tsx` and `maps-review/main.tsx`).
- Production build (`npm run build -w @vivu/api` & `@vivu/web`): **PASS** (no CSS syntax warnings).
- Web unit tests (`npm test -w @vivu/web`): **PASS** (10/10 files, 59/59 tests). Note: `Navigation.spec.tsx` still logs non-failing React `act(...)` warnings from the unawaited mount fetch inside that test file.
- API HTTP boundary tests (`npm test -w @vivu/api -- reviews-http`): **PASS** (7/7 tests).
- API PostgreSQL integration tests (`apps/api/test/reviews.spec.ts`): **Not Run** in this sandbox (no PostgreSQL instance reachable at `127.0.0.1:55432`). Run locally against Compose PostgreSQL after `npm run db:migrate` to confirm full database acceptance before merging to `main`.

## Open Points

- OP08 (file limits, retention, orphan cleanup, repeat-visit rules) — remains open.
- OP19 (moderation reasons/appeals and initial review publication policy) — remains open.
- OP20 (Admin provisioning, audit retention, and explicit private-evidence reviewer grants) — remains open; `ADMIN` has no implicit private attachment access.
