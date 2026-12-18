# Issue #54 Acceptance Evidence — US015 & US016 Budgets, Expenses, and VND Balances

Branch: `feat/54-trip-budgets-expenses` (branched from `origin/main` at `59df33f`)

## Verification Commands & Outcomes

All checks below ran in `C:\Users\Lan\Documents\Github\ViVu-tasks\feat-54-trip-budgets-expenses` against an isolated disposable PostgreSQL 18 cluster (`TEST_DATABASE_URL` configured, `MAIL_MODE=preview`), which was stopped and deleted after execution:

- `python tools/validate_docs.py`: **PASS** (`155` Markdown files, `10` features, `23` user stories, `169` acceptance scenarios, `10` JSON API contracts)
- `npm run lint`: **PASS** (`0` errors; `2` pre-existing warnings in unrelated `VietnamMap.tsx` and `maps-review/main.tsx`)
- `npm run typecheck`: **PASS** (`@vivu/api` and `@vivu/web`)
- `npm exec -w @vivu/api -- drizzle-kit check`: **PASS** (`0004_budget_expenses.sql` verified with `ON DELETE RESTRICT` on member FKs)
- `npm test -w @vivu/api`: **PASS** (`20/20` suites passed, `228/228` tests passed, `0` skipped; includes `apps/api/test/expenses.spec.ts`, `trips.service.spec.ts`, `accounts-migrations.spec.ts`, `drizzle-migrations.spec.ts`, and `catalog-discovery.spec.ts`)
- `@vivu/web` Vitest (`happy-dom`): **PASS** (`10/10` files passed, `54/54` tests passed; includes `apps/web/test/TripExpensesPanel.spec.tsx` `3/3`)
- `npm run build`: **PASS** (`nest build` and `tsc -b && vite build`)

## US015 & US016 Acceptance Criteria Outcomes

- **US015-AC01:** Verified in `expenses.spec.ts` — valid active payer, nonempty active participants, and positive integer VND amount commit `expenses` and `expense_shares` atomically with exact sum invariant.
- **US015-AC02:** Verified in `expenses.spec.ts` — cross-trip payers/participants, deactivated members, empty participant arrays, zero/decimal/over-`BIGINT` amounts, blank descriptions, and invalid calendar dates (`2026-02-30`) return `400` with zero partial rows written.
- **US015-AC03:** Verified in `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` — updating budget (`PATCH /api/v1/trips/:tripId/budget`) and recording a valid over-budget expense persists cleanly and surfaces over-budget status (`Over budget by 50.000 VND`).
- **US015-AC04:** Verified in `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` — both `EDITOR` and `VIEWER` members are denied all financial writes (`403 OWNER_ONLY_FINANCIAL_WRITE`) while keeping read access (`200`); outsiders and deactivated members receive `404`; untrusted browser origins fail CSRF (`403`).
- **US016-AC01 & US016-AC02:** Verified in `expenses.spec.ts` (`splitEqualVnd` unit + HTTP PostgreSQL tests) — `100000 / 3` allocates `[33334, 33333, 33333]` and `2 / 3` allocates `[1, 1, 0]` by ascending `memberId`.
- **US016-AC03:** Verified in `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` — `GET /api/v1/trips/:tripId/balances` computes `paid`, `allocated`, and `balance = paid - allocated` using `BIGINT`/`BigInt` arithmetic (including `9007199254740995` VND > `Number.MAX_SAFE_INTEGER`) with group net balance summing strictly to `0`.
- **US016-AC04:** Verified in `expenses.spec.ts` — deactivating a historical participant (`trip_members.active = false`) leaves stored historical shares untouched, keeps the historic member in `GET /balances` so group net stays `0`, blocks private reads (`404`), and blocks reuse in new expenses (`400`).
- **US016-AC05:** Verified in `expenses.spec.ts` and `TripExpensesPanel.spec.tsx` — Owner expense edits and deletions recalculate shares and balances atomically, and deleting a `Trip` cascades cleanly.
