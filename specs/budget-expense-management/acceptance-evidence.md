# Issue #54 — US015 & US016 local acceptance evidence

Date: 25 December 2026 (Asia/Saigon). Branch: `feat/54-trip-budgets-expenses` (integrated with `origin/main` `6e2c978`).
Source build SHA-256: `f09cb9b216983b208b75cde0848f1973d54d9d2a90e365180cd135b0e1feafe0`.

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
