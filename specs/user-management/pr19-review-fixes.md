# PR #19 review fixes

Date: 30 November 2026

Pull request: [Implement verified accounts, sessions and role-based access](https://github.com/VuxLaan156/ViVu/pull/19).
Feedback: [Requested changes covering six issues](https://github.com/VuxLaan156/ViVu/pull/19#pullrequestreview-6104028689).

Status: This report accompanies the PR #19 review-fix commit on
`feat/7-account-login-register-role-access`. The user authorized committing and
pushing the reviewed fixes after local verification.

This document explains the local fixes and their validation. Existing local account databases and the root `.env`
were preserved; database verification used disposable PostgreSQL databases.

## Issue 1: Hardcoded database names break normal local workflows

### Problem

The migration command refused databases other than `vivu_rebuild` unless an
additional opt-in was supplied. Account tests required exactly
`vivu_rebuild_test`. These restrictions conflicted with Compose and Drizzle's
normal application database, `vivu`, and caused verification to fail when no
test database was configured.

### Fix

- Removed the database-name gate from
  [migrate.cjs](../../apps/api/scripts/migrate.cjs). Migration now uses
  `DATABASE_URL`, retaining schema, history and checksum preflight checks.
- Updated [db-helper.ts](../../apps/api/test/db-helper.ts) to accept local
  databases ending in `_test`. Unsafe configured targets still fail before a
  pool is opened. Tests create and remove randomly named disposable databases;
  they do not reset the configured parent database.
- Wrapped database-backed account fixtures, hooks and cases in a conditional
  suite. They skip when `TEST_DATABASE_URL` is absent or empty. Independent
  Google token-verification tests still run without PostgreSQL.
- Aligned the main migration test suite with the same environment-loading and
  skip behavior.
- Updated [account initialization](../../tools/init_accounts.cjs),
  [environment examples](../../.env.example),
  [CI configuration](../../.github/workflows/ci.yml) and
  [CI database preparation](../../tools/prepare-ci.cjs) to use `vivu`,
  `vivu_test` and `vivu_browser`. Compose and Drizzle already defaulted to
  `vivu`, so their defaults did not need changes.
- Made [Playwright configuration](../../playwright.config.ts),
  [browser API startup](../../tools/browser-api.cjs) and browser tests accept
  local disposable database names ending in `_browser`.

### Verification

Migration and replay both passed against a fresh database named `vivu`, without
the old upgrade opt-in. With a configured `vivu_test` database, all 114 API tests
passed. Without a test URL, 40 API tests passed and 74 database cases skipped.
Environment regressions also check unsafe targets, initializer defaults and
preservation of an existing `.env`.

## Issue 2: CSRF middleware rejects bodyless and Bearer-only requests

### Problem

The global middleware required JSON content type and browser-specific headers
on every mutation. Consequently, bodyless logout and Trip deletion returned
403, and Bearer-only clients could not perform contracted mutations without
supplying browser headers.

### Fix

Updated [app.ts](../../apps/api/src/app.ts):

- Require JSON content type only when the request declares a body through
  nonzero `Content-Length` or `Transfer-Encoding`.
- Exempt correctly shaped Bearer requests with no `Cookie` header from the
  browser `Origin` and `X-Vivu-Request` checks. Protected handlers still
  validate the session; the exemption itself does not authenticate a request.
- Keep browser CSRF checks whenever a cookie header is present, including
  requests that also supply a Bearer token.
- Keep JSON content-type enforcement for requests with bodies, including
  Bearer-only requests.

### Verification

[HTTP regression tests](../../apps/api/test/accounts-http.spec.ts) cover bodyless
logout and deletion, Bearer profile and Trip reads, Bearer Trip creation and
deletion, cookie-bearing mutations without browser headers, and non-JSON
Bearer request bodies. The new bodyless/Bearer tests reproduced 403 failures
against the original middleware and passed after restoring the fix.

## Issue 3: Unused schema and private migration compatibility code

### Problem

The branch contained obsolete verification tables and a User version column
from an earlier signup design. It also retained an unused helper, duplicate
legacy account SQL files, and hash-transition exceptions for unpublished
private-branch migrations.

### Fix

- Removed `email_verifications`, `verification_dispatches` and
  `users.verification_version` from the
  [Drizzle schema](../../apps/api/src/db/schema.ts).
- Removed the unused `compareVersion()` helper and corresponding row property
  from [repository.ts](../../apps/api/src/accounts/repository.ts). Active signup
  optimistic concurrency remains in place.
- Deleted duplicate legacy `002_accounts.sql` and `003_email_first_signup.sql`,
  the separate unpublished Drizzle email-first migration, its snapshot, and
  `migration-hash-transitions.cjs`.
- Regenerated [0001_accounts.sql](../../apps/api/drizzle/0001_accounts.sql) from
  the active schema and updated its snapshot and journal. One account migration
  now extends the unchanged `main` Drizzle baseline with all active account and
  email-first signup tables.
- Retained custom SQL for email normalization and collision checks, revocation
  of pre-authentication sessions, and deferred Google identity constraints.
- Simplified the [migration runner](../../apps/api/scripts/migration-runner.cjs)
  to adopt only the original legacy Trip migration history. Unknown history and
  semantic edits to applied migrations remain rejected.
- Updated the account documentation and replaced tests for obsolete private
  transitions with clean-schema and supported legacy-history coverage.

### Verification and compatibility boundary

The generated schema contains 12 active tables and two Drizzle journal entries:
the original baseline and the account migration. Generation reports no further
schema changes. Tests cover fresh creation, replay, supported legacy adoption,
preserved users and Trip ownership, checksum rejection, normalization collisions,
rollback and concurrent initialization. A regression explicitly verifies that
the removed tables and version column are absent.

This consolidation targets the unpublished PR before merge. A database that
already applied the older private account migrations needs owner-controlled
reconciliation; the runner does not silently rewrite those hashes. Existing
local account databases were not migrated or reset during this work.

## Issue 4: Display-name updates have no signed-in UI

### Problem

US002 includes updating the display name, and `PATCH /api/v1/me` already
implemented it. The signed-in header displayed only static account information
and a sign-out button, so users could not complete the scenario in the browser.

### Fix

Added an inline editor in [App.tsx](../../apps/web/src/App.tsx), with supporting
[account styles](../../apps/web/src/accounts/accounts.css):

- An **Edit display name** button opens an input initialized from the current
  profile.
- **Save name** sends only `{ displayName }` to `PATCH /api/v1/me` and replaces
  the displayed profile with the server response.
- Saving disables the input, save, cancel and sign-out controls.
- Server field errors appear in a `role="alert"` region associated with the
  input. The user can correct the value and retry.
- **Cancel** closes the editor without saving. Reopening restores the current
  saved name.
- A 401 while saving returns the user to sign-in with the session-expiry notice.

### Verification

[Web tests](../../apps/web/test/App.spec.tsx) cover the PATCH payload, returned
profile, saving state, validation errors, cancellation and session expiry.
[Browser acceptance](../../tests/browser/accounts.spec.ts) saves a name through
the real API, reloads the page to verify persistence, and checks the editor at
a 390-pixel mobile viewport. The mobile screenshot was visually inspected.

## Issue 5: Unrelated VS Code Python preferences

### Problem

The PR added personal Python environment settings to the shared VS Code
workspace configuration, outside the account feature's scope.

### Fix and verification

Restored [.vscode/settings.json](../../.vscode/settings.json) to `main` by removing
`python.terminal.useEnvFile` and `python-envs.defaultEnvManager`. A direct diff
against `origin/main` confirmed that the settings file has no remaining changes.
No runtime test was needed for this configuration restoration.

## Issue 6: Missing authentication contract regressions

### Problem

Existing tests did not exercise a live Bearer session, conflicting cookie and
Bearer credentials, or password login against a passwordless Google account.
These gaps could hide regressions in compatibility and public error parity.

### Fix

Extended [accounts-http.spec.ts](../../apps/api/test/accounts-http.spec.ts) and
[accounts-sessions.spec.ts](../../apps/api/test/accounts-sessions.spec.ts):

- Create a real session and use its Bearer token on `GET /api/v1/me` and
  `GET /api/trips`, as well as Trip mutations.
- Present different valid cookie and Bearer sessions and assert
  `400 AMBIGUOUS_SESSION` on protected profile and Trip reads.
- Create a Google account with its identity binding and no password hash.
  Attempt password login and compare its public error with wrong-password and
  nonexistent-account failures: all return `401 INVALID_CREDENTIALS`, with
  zero sessions created.
- Compare public HTTP error fields while checking request IDs separately,
  since each request intentionally receives its own identifier.

### Verification

Both HTTP and service-level authentication cases passed as part of the full
114-test API suite.

## Overall validation

| Check | Observed result |
|---|---|
| `npm run verify`, test database configured | Documentation, lint and typechecks passed; 13 API suites / 114 tests and 4 web tests passed |
| API tests without a test database | 40 passed; 74 database cases skipped |
| `npm run build` | API and web builds passed |
| `npm run test:e2e` | All 16 browser cases passed |
| `npm run db:migrate`, fresh `vivu` database | Passed on first execution and replay |
| `npm run db:generate` | 12 tables; no remaining schema changes |
| `git diff --check` | Passed |
| Formatting of modified code | Passed |
| Repository-wide `npm run format:check` | Flags CRLF endings in 40 untouched checkout files; all 40 pass after newline normalization |

An independent review found no important actionable findings. These are local
results obtained before commit and push; no remote CI run, deployment, live email
delivery or live Google sign-in is claimed. Additional validation context is recorded in
[acceptance evidence](acceptance-evidence.md).
