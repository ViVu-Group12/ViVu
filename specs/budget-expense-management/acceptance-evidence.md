# Issue #97 — Group & Expenses integration with #116

On 2 January 2027, the local integration combined `fix/97-manage-group-workspace` at `8767f51` with `main` at `4ae6675`. The Windows worktree and its test copy both returned SHA-256 `aae5e8e5e04cab3b040586131451ca1a6ecc11dddfa2bebd9f33e75f959b3737` from `python tools/identify_build.py`. The API and browser suites used separate databases on an isolated PostgreSQL 18.6 server.

- `npm test -w @vivu/web -- Navigation.spec.tsx TripExpensesPanel.spec.tsx Collaboration.spec.tsx` passed all 35 tests. The participant response identifies the signed-in payer through `currentMemberId`. Switching trips cleared the expense description and invitation email.
- `npm run test:e2e -- tests/browser/expenses.spec.ts` passed both Chromium tests. The saved Trip card opened `#group/<tripId>` through **Manage Group**. Members and expenses appeared side by side. Reloading kept the workspace and saved budget.
- US015-AC01 and AC04–AC07 — The Viewer recorded a payment with a fixed payer and could not change the budget. After promotion, the Editor cancelled deletion without sending a request, then deleted only Shared seafood. Viewer lunch remained until the Owner confirmed its deletion. Neither role could edit another payer’s entry.
- US015-AC03 and US016-AC05 — Editing the dinner to 100000 VND showed 50000 VND over budget and 50000 VND still to contribute. Clearing the limit removed the over-budget warning. Deleting the expense cleared the list.

`npm run verify` passed documentation validation, lint, typechecking, 385 API tests and 159 web tests. `npm run test:e2e` passed 42 tests with no failures and skipped two pending discovery tests.

The earlier reports below describe the interfaces and permissions tested on those builds.

# Issue #116 — Trip expense permissions

Local run on 1 January 2027, Windows, Node 24.22.1 and PostgreSQL 18.6. Branch `feat/116-member-expense-permissions` with review fixes based on `2e7bd4e`.
Source build SHA-256 from `python tools/identify_build.py` was `d38f6471744c343f361cdf28c280e16d17b156aedee4182c5eec3ca8e31d2c63`.

Verification ran outside the Vite-blocked `.local` directory in a copy with the same build fingerprint as the worktree. The API and browser suites used separate databases in a temporary PostgreSQL cluster. The #54 report below describes the previous Owner-only rules.

- `npm run verify` passed documentation validation, lint, typechecking, all 385 API tests and all 150 web tests. The panel tests checked Edit and Delete visibility for each role on both own and other members’ payments. Cancelling sent no DELETE requests.
- `npm run test:e2e -- tests/browser/expenses.spec.ts` passed both Chromium tests in the Itinerary Expenses drawer. The Viewer could record a payment with a read-only payer field. The Owner could delete another member’s payment and had no Edit button for it.
- `npm run test:e2e` passed 42 Chromium tests with zero failures. Two pending discovery tests were skipped.

| Criterion | Observed result |
| --- | --- |
| US015-AC01 | Pass. API tests created payments for all three roles and returned the caller's member ID. The browser recorded a Viewer payment. |
| US015-AC02 | Pass. API tests rejected supplied payers, invalid participants and invalid amounts without partial inserts. |
| US015-AC03 | Pass. Browser and API tests saved spending above the budget and displayed the excess. |
| US015-AC04 | Pass. Owner set and cleared the budget. Editor and Viewer updates returned 403 without changing it. |
| US015-AC05 | Pass. Each payer updated their own expense. Non-payer edits returned 403, including for the Owner. After each rejected edit (400 or 403), PostgreSQL expense and share rows and the reported total were unchanged. |
| US015-AC06 | Pass. All roles deleted their own entries. Owner and Editor deleted other payments. After demotion, DELETE returned 403 and left expense rows, shares and total spending unchanged. |
| US015-AC07 | Pass. The Editor cancelled without sending DELETE, then confirmed exactly one DELETE for Shared seafood. Viewer lunch remained visible until the Owner confirmed its deletion. |
| US015-AC08 | Pass. PostgreSQL tests covered invalid sessions, inactive members, outsiders, foreign expenses and role changes. |
| US016-AC01 | Pass. API split 100000 into 33334, 33333 and 33333. |
| US016-AC02 | Pass. API split 2 into 1, 1 and 0. |
| US016-AC03 | Pass. Active members could read balances. API tests checked paid minus allocated and zero group net across pages. |
| US016-AC04 | Pass. Deactivation preserved historical shares. Edits retained existing inactive participants and rejected new inactive ones. |
| US016-AC05 | Pass. Authorized edits and deletions updated expenses, shares, total spending and balances. |

# Issue #54 — US015 & US016 local acceptance evidence

Date: 25 December 2026 (Asia/Saigon). Branch: `feat/54-trip-budgets-expenses` (integrated with `origin/main` `6e2c978`).
Source build SHA-256: `fe9c61ea63a56acaa0beb4350792848be1d78434d255d826178d28314156ab28`.

## Environment and actual outcomes

Windows, isolated disposable PostgreSQL 18 cluster (`MAIL_MODE=preview`, stopped and deleted in `finally`), local unit, PostgreSQL HTTP integration, and Playwright browser E2E suites. Production deployment was not run.

| Check | Actual outcome |
|---|---|
| `python tools/validate_docs.py` | Exit0: 157 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 JSON API contracts passed. |
| `python tools/test_validate_docs.py` | Exit0: 4/4 validator tests passed. |
| `npm run db:check` | Exit0: `0006_budget_expenses.sql` matches Drizzle snapshot and 18-table schema (`trip_members(trip_id, id)` + `expenses(trip_id, id)` unique keys, composite FKs with `ON DELETE RESTRICT` on member FKs and `ON DELETE CASCADE` on `expense_shares` -> `expenses`). |
| `npm run db:migrate` (x2) & `npm run db:seed` | Exit0: fresh migration, idempotent replay, and seed passed on isolated PostgreSQL 18. |
| `npm run lint` | Exit0: 0 errors, 2 pre-existing warnings (`VietnamMap.tsx`, `maps-review/main.tsx`). |
| `npm run typecheck` | Exit0 across `@vivu/api` and `@vivu/web`. |
| `npm run build` | Exit0: `@vivu/api` and `@vivu/web` built cleanly. |
| `@vivu/api` Jest (PostgreSQL 18) | Exit0: 27/27 suites passed, 287/287 tests passed, 0 skipped (`expenses.spec.ts` 6/6, including real `SessionGuard` `401` across all 8 endpoints). |
| `@vivu/web` Vitest (`happy-dom`) | Exit0: 14/14 files passed, 82/82 tests passed, 0 skipped (`TripExpensesPanel.spec.tsx` 5/5). |
| Playwright E2E (`npm run test:e2e`) | Exit0: 40 passed, 0 failed, 2 pre-existing `test.fixme` skipped (`tests/browser/expenses.spec.ts` 2/2). |

## US015 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US015-AC01 | Pass. `expenses.spec.ts` and `tests/browser/expenses.spec.ts` verified valid active payer, nonempty active participants, and positive integer VND commit `expenses` and `expense_shares` atomically with exact sum invariant. |
| US015-AC02 | Pass. `expenses.spec.ts` verified cross-trip/inactive members, empty/duplicate/`>200` participant arrays, zero/decimal/over-BIGINT amounts, blank/`501`-char descriptions, malformed UUIDs, invalid dates, and pagination bounds return `400` with zero writes; missing/cross-trip `expenseId` returns `404`; direct cross-trip SQL inserts fail PostgreSQL composite FKs (`23503`). |
| US015-AC03 | Pass. `expenses.spec.ts`, `TripExpensesPanel.spec.tsx`, and `tests/browser/expenses.spec.ts` verified setting/clearing (`null`/`"0"`/positive) budget via `PATCH /api/v1/trips/:tripId/budget` with `expectedVersion` optimistic locking (`409 STALE_TRIP_VERSION` on stale version), reading server-computed `totalSpent` via `GET /api/v1/trips/:tripId/budget`, reloading itinerary with non-null BigInt `budget_vnd`, saving over-budget expenses, and rendering/clearing over-budget status. |
| US015-AC04 | Pass. `expenses.spec.ts`, `TripExpensesPanel.spec.tsx`, and `tests/browser/expenses.spec.ts` verified real `SessionGuard` returns `401` across all 8 endpoints for missing/invalid/revoked/expired sessions, Editor/Viewer financial writes return `403 OWNER_ONLY_FINANCIAL_WRITE` with zero DB mutation, outsiders and deactivated members receive `404` on all read/write routes, and untrusted origins fail CSRF `403`. |

## US016 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US016-AC01 | Pass. `expenses.spec.ts` verified `100000 / 3` allocates `33334`, `33333`, `33333` in ascending `memberId` order. |
| US016-AC02 | Pass. `expenses.spec.ts` verified `2 / 3` allocates `1`, `1`, `0` in ascending `memberId` order. |
| US016-AC03 | Pass. `expenses.spec.ts`, `TripExpensesPanel.spec.tsx`, and `tests/browser/expenses.spec.ts` verified `GET /api/v1/trips/:tripId/balances` returns exact BigInt `paid`, `allocated`, `balance = paid - allocated`, and server-computed full-trip `groupNet: "0"` across paginated responses. |
| US016-AC04 | Pass. `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` verified deactivating a historical participant keeps stored shares intact, allows editing that historical expense while preserving already-referenced inactive members (and rejecting newly added inactive members), keeps zero-sum balances, restricts direct `DELETE` on referenced `trip_members` (`23001`/`23503`), and preserves authorized Trip deletion (`204`). |
| US016-AC05 | Pass. `expenses.spec.ts`, `TripExpensesPanel.spec.tsx`, and `tests/browser/expenses.spec.ts` verified Owner edits (`PATCH /api/v1/trips/:tripId/expenses/:expenseId`) and confirmed deletions (`DELETE /api/v1/trips/:tripId/expenses/:expenseId`) recalculate shares and totals atomically with pagination support (`pageSize=20`) and coordinated Itinerary drawers. |
