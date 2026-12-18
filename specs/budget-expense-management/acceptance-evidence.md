# Issue #54 — US015 & US016 local acceptance evidence

Date: 19 December 2026 (Asia/Saigon). Branch: `feat/54-trip-budgets-expenses`.
Source build SHA-256: `53dc10423294de04324fe79e50c7709ad60d2aff73223e7bc91a2505629dd3da`.

## Environment and actual outcomes

Windows, isolated disposable PostgreSQL 18 cluster (`MAIL_MODE=preview`, stopped and deleted in `finally`), local unit and HTTP integration suites. Remote CI and production deployment were not run.

| Check | Actual outcome |
|---|---|
| `python tools/validate_docs.py` | Exit0: 155 Markdown files, 10 features, 23 user stories, 169 acceptance scenarios, 10 contracts passed. |
| `npm exec -w @vivu/api -- drizzle-kit check` | Exit0: `0004_budget_expenses.sql` matches Drizzle snapshot and schema cleanly (`ON DELETE RESTRICT` on member FKs). |
| `npm run lint` | Exit0: 0 errors, 2 pre-existing warnings (`VietnamMap.tsx`, `maps-review/main.tsx`). |
| `npm run typecheck` | Exit0 across `@vivu/api` and `@vivu/web`. |
| `npm run build` | Exit0: `@vivu/api` and `@vivu/web` built cleanly. |
| `@vivu/web` Vitest (`happy-dom`) | Exit0: 10/10 files passed, 54/54 tests passed (`TripExpensesPanel.spec.tsx` 3/3). |
| `npm test -w @vivu/api` | Exit0: 20/20 suites passed, 228/228 tests passed, 0 skipped on isolated PostgreSQL 18. |

## US015 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US015-AC01 | Pass. `expenses.spec.ts` verified valid active payer, nonempty active participants, and positive integer VND commit `expenses` and `expense_shares` atomically with exact sum invariant. |
| US015-AC02 | Pass. `expenses.spec.ts` verified cross-trip/inactive members, empty participant arrays, zero/decimal/over-BIGINT amounts, blank descriptions, and invalid dates return `400` with zero writes. |
| US015-AC03 | Pass. `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` verified setting budget via `PATCH /v1/trips/:tripId/budget`, reading server-computed `totalSpent` via `GET /v1/trips/:tripId/budget`, saving over-budget expenses, and rendering over-budget status. |
| US015-AC04 | Pass. `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` verified Editor/Viewer financial writes return `403 OWNER_ONLY_FINANCIAL_WRITE`, outsiders/inactive members receive `404`, and untrusted origins fail CSRF `403`. |

## US016 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US016-AC01 | Pass. `expenses.spec.ts` verified `100000 / 3` allocates `33334`, `33333`, `33333` in ascending `memberId` order. |
| US016-AC02 | Pass. `expenses.spec.ts` verified `2 / 3` allocates `1`, `1`, `0` in ascending `memberId` order. |
| US016-AC03 | Pass. `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` verified `GET /v1/trips/:tripId/balances` returns BigInt `paid`, `allocated`, and zero-sum `balance = paid - allocated` across pages. |
| US016-AC04 | Pass. `expenses.spec.ts` verified deactivating a historical participant keeps stored shares intact, keeps zero-sum balances, restricts direct `DELETE` on referenced `trip_members` (`23001`), and preserves authorized Trip deletion (`204`). |
| US016-AC05 | Pass. `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` verified Owner edits (`PATCH`) and confirmed deletions (`DELETE`) recalculate shares and totals atomically with pagination support (`pageSize=20`). |
