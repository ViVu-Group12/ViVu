# Issues #53 & #62 Acceptance Evidence — US013 Trip Invitations & US014 Member Permissions

Branch: `feat/53-trip-invitations` (merged with `origin/main` at `e681a57`)
Date: `2026-12-24`
Source build SHA-256: `2b0e8928713e3dbaf494da59f058f070e350d09625f2bbacf5d6ee29fc8201bc`

## Verification Commands & Outcomes

Executed locally on Linux with Docker PostgreSQL 16 (`postgres:16-alpine` on `127.0.0.1:55432`, isolated disposable databases via `TEST_DATABASE_URL`):

- `python3 tools/validate_docs.py`: **PASS** (`Exit0`)
- `python3 tools/test_validate_docs.py`: **PASS** (`4/4` tests)
- `npm run format:check`: **PASS**
- `npm run lint`: **PASS** (`0` errors; `2` pre-existing warnings in unrelated `VietnamMap.tsx` and `maps-review/main.tsx`)
- `npm run typecheck`: **PASS** (`@vivu/api` and `@vivu/web`)
- `npm run build`: **PASS** (`nest build` and `tsc -b && vite build`)
- `npm run db:check`: **PASS** (`drizzle-kit check` verified `0005_trip_invitations.sql`, `schema.ts`, snapshot, and journal)
- `node tools/verify-ci-tests.cjs` (PostgreSQL 16): **PASS** (`Exit0`)
  - `@vivu/api` (Jest): `26/26` suites, `281/281` tests passed, `0` skipped (`collaboration.spec.ts`, `trips.service.spec.ts`, `drizzle-migrations.spec.ts`, `accounts-migrations.spec.ts`)
  - `@vivu/web` (Vitest): `13/13` files, `77/77` tests passed, `0` skipped (`Collaboration.spec.tsx` `6/6`)
- `git diff --check`: **PASS**

## US013 & US014 Summary

Detailed per-AC mappings (US013-AC01–AC04, US014-AC01–AC05) are maintained in
`specs/collaborative-planning/acceptance-evidence.md`.

### Explicit Boundaries
- **US014-AC05:** Verified against a test-only `historical_shares` foreign key referencing `trip_members(id)`; real budget/expense tables land under US015–US016 (#54 / PR #77).
- **Browser E2E:** Playwright E2E was not re-run locally in this pass and collaboration-specific browser E2E coverage remains a follow-up once PR #74 and PR #77 land on `main`.
