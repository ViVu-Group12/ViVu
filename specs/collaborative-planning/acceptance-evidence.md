# Issues #53 & #62 collaborative planning acceptance evidence

Date: 24 December 2026 (UTC). Branch: `feat/53-trip-invitations` (merged with `origin/main` at `e681a57`).
Source build SHA-256: `4fb298c500f1d14ad0fa6510f71c273d08972cb9e877ae1b9524295644743e9e`.
Computed via `python3 tools/identify_build.py` over application, test, workflow, and configuration files.
See [data model](data-model.md) and [OpenAPI contract](contracts/openapi.json).

## Environment and actual outcomes

Linux, Node 24, Docker PostgreSQL 16 (`postgres:16-alpine`, `vivu-postgres-1` on `127.0.0.1:55432`) with disposable isolated databases created per Jest integration suite via `TEST_DATABASE_URL=postgresql://vivu:vivu@127.0.0.1:55432/vivu_test`.

| Check | Actual outcome |
|---|---|
| `python3 tools/validate_docs.py` | Exit0: Markdown docs, features, stories, scenarios, contracts, and evidence traceability passed. |
| `python3 tools/test_validate_docs.py` | Exit0: 4/4 validator regression tests passed. |
| `npm run lint` | Exit0: 0 errors, 2 pre-existing warnings (`VietnamMap.tsx`, `maps-review/main.tsx`). |
| `npm run typecheck` | Exit0: `@vivu/api` and `@vivu/web` TypeScript checks passed. |
| `npm run build` | Exit0: NestJS API (`nest build`) and Vite web bundle (`tsc -b && vite build`) built cleanly. |
| `npm run db:check` | Exit0: `drizzle-kit check` verified `0005_trip_invitations.sql`, `schema.ts`, snapshot, and journal. |
| `npm run format:check` | Exit0: Prettier check passed across all matched files. |
| `node tools/verify-ci-tests.cjs` (PostgreSQL 16) | Exit0: API Jest `26/26` suites, `281/281` tests passed (`0` skipped, including `collaboration.spec.ts`, `trips.service.spec.ts`, `drizzle-migrations.spec.ts`, `accounts-migrations.spec.ts`); Web Vitest `13/13` files, `77/77` tests passed (`0` skipped, including `Collaboration.spec.tsx` `6/6`). |
| `git diff --check` | Exit0: no whitespace or conflict-marker issues. |

Playwright browser E2E (`npm run test:e2e`) was not executed in this local pass and no collaboration-specific Playwright E2E spec exists yet. No deployment or production-database upgrade is claimed.

## US013 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US013-AC01 | Pass. `collaboration.spec.ts` verifies Owner creates email-bound single-use `EDITOR`/`VIEWER` 6-character code (`[A-Z0-9]{6}` with letter + digit), 7-day (`168 hours`) expiry, HMAC-SHA256 `code_hash` stored in `trip_invitations`, no `invitationUrl`/`code_hash` leaked, `GET /invitations` returns active pending invites without secret codes, and non-members (`404`) / non-Owners (`403`) / invalid inputs (`400`) are rejected with zero persistence. `Collaboration.spec.tsx` verifies Owner create, copy, pending-list reload, 400 `fieldErrors` feedback, and revoke flows. |
| US013-AC02 | Pass. `collaboration.spec.ts` verifies matching verified Traveler accepts uppercase or lowercase code, concurrent double-accept resolves `[200, 404]` with single consumption, membership is created or reactivated reusing the same `member.id`, and `GET /trips` persists `role` and `memberCount`. `Collaboration.spec.tsx` verifies whitespace-padded lowercase paste, in-flight disabled controls, refresh isolation, and My Trips role/count rendering. |
| US013-AC03 | Pass. `collaboration.spec.ts` verifies wrong email (`404`), malformed codes (`400`), unknown/expired/revoked/used codes (`404`), unauthenticated (`401`), unverified account (`401`), non-Traveler Admin (`403` without consuming invite), re-revoking (`404`), and per-account rate limiting (`429` with `Retry-After > 0` isolated per account). `Collaboration.spec.tsx` verifies `404`, `429 Retry-After`, `403`, and `401` UI handling. |
| US013-AC04 | Pass. `collaboration.spec.ts` verifies active `EDITOR` and active `OWNER` accepting repeated invitations preserve existing active roles, consume the code, and keep exact member row count without duplication. |

## US014 scenario mapping

| Scenario | Verification and actual result |
|---|---|
| US014-AC01 | Pass. `collaboration.spec.ts` verifies Owner promotes `VIEWER` to `EDITOR` (`PATCH /members/:id`), and Editor immediately performs valid Activity `POST`, `PATCH`, and `DELETE` while remaining blocked (`403`) from Trip-Owner-only mutations (`PATCH /trips/:id`, invitations, member management). |
| US014-AC02 | Pass. `collaboration.spec.ts` verifies `VIEWER` direct API writes (`POST /activities`, `PATCH /trips/:id`, member/invitation mutations) return `403` with zero database mutation (`activities` count remains `0`), while `GET /members` masks emails from non-Owners. `Collaboration.spec.tsx` checks that the Viewer sees no Owner write controls and never fetches `/invitations`. |
| US014-AC03 | Pass. `collaboration.spec.ts` verifies `DELETE /members/:id` (`204`) immediately denies private Trip reads/writes (`GET /trips/:id`, `GET /itinerary`, `GET /members`, `POST /activities` return `404`), excludes the Trip from `GET /trips`, revokes outstanding invitations for that email, and returns `404` on subsequent mutations against the inactive member. `Collaboration.spec.tsx` verifies confirmation guard before deactivation (cancel triggers zero `DELETE` calls) and refreshes both member and invitation lists after confirmation. |
| US014-AC04 | Pass. `collaboration.spec.ts` verifies attempting to demote (`PATCH`) or remove (`DELETE`) the sole active Owner returns `409` and leaves `trip_members` unchanged (`role = 'OWNER', active = true`). |
| US014-AC05 | Pass. `collaboration.spec.ts` verifies removing a member referenced by a test-only `historical_shares(member_id uuid references trip_members(id), amount bigint)` foreign key sets `active = false` while preserving the historical share row (`12345`) and reuses the exact same `member.id` upon re-invitation. Real expense/share tables ship under US015–US016 (PR #77). |


## Issue #87 regression (30 December 2026)

Linux, Node 26.13.0 locally / Node 24 in GitHub Actions CI (`validate_docs.py`, `test_validate_docs.py`, `format:check`, `lint`, `typecheck`, `build`, and `@vivu/web` Vitest verified locally; API Jest and Playwright `create-trip.spec.ts` verified in CI on PostgreSQL 16). Source build SHA-256: `1779b34cf0bfecc0a42da1625219eadfcae22daef51d9d33df75543077112f08`.

| Scenario | Outcome | Evidence |
|---|---|---|
| US013-AC05 | Pass | `validate_docs.py` (177 scenarios), `test_validate_docs.py` (4/4), `format:check`, `lint`, `typecheck`, and `build` exited `Exit0`. Vitest passed `19/19` files (`122/122` tests, including `Navigation.spec.tsx` `9/9` covering create/edit guidance, post-create notice, absence of invite inputs/controls, and zero `/invitations` requests, plus `Collaboration.spec.tsx` `6/6`). |

## Issue #97 — Group & Expenses navigation (1 January 2027)

Branch `fix/97-manage-group-workspace`, based on `ec7ce44`. The local Windows build used Node 24 and PostgreSQL 18.6. The worktree and test copy both returned `3fc0c54f9bbd2c7738b75dd4fdafc02dcdc996ee6e95608bf8f399012d36952e` from `python tools/identify_build.py`.

- US013-AC05 — `Navigation.spec.tsx` covers the Trip form guidance, post-create notice and absence of invitation requests from the form. The saved Trip card opens `#group/<tripId>` through `Manage Group`. The edit form uses `Manage Group & Expenses`. Cancelling navigation from the edit shortcut or header keeps the unsaved Trip name.
- US014-AC02 — `Navigation.spec.tsx` checks that the Editor sees the access notice and cannot create invitations or change roles. Changing a member’s role as Owner triggers a new expense read. `Collaboration.spec.tsx` covers Viewer controls and `collaboration.spec.ts` checks denied API writes.
- Navigation — Browser history opens the group even when the create form is active. The Itinerary header protects an unsaved activity and allows return to the same Itinerary. Direct links show loading, call `onExpired` on 401 and show recovery on 404. The error card returns to My Trips even after entry from Itinerary.

`npm run verify` passed documentation validation, lint, typechecking, 384 API tests and 155 web tests. `npm run test:e2e` passed 42 tests with two pending discovery tests skipped. In `tests/browser/create-trip.spec.ts`, both workspace entry points showed `Create Code`, cancelling preserved the draft and Itinerary had no Group or Expenses drawer buttons.
