# US001 account registration implementation plan

> **For agentic workers:** Use superpowers:executing-plans; user approved planning and implementation together.

**Goal:** Verify email before creating persistent Traveler accounts safely under concurrency.
**Architecture:** Extend existing NestJS app using its Database abstraction; parameterized
repositories, version-checked verification transactions and mail adapters. React shares
same-origin API calls with the existing Trip app.
**Tech Stack:** New main's npm workspaces, NestJS, React/Vite, TypeScript and PostgreSQL16.
**Spec:** [US001](spec.md), [design](../rebuild-design.md).

## Global constraints

Use the approved [design](../rebuild-design.md), [constitution](../../../.specify/memory/constitution.md)
and current main's apps/api and apps/web workspaces. Preserve migration 001 and Trip
semantics. Do not use old runtime source or historical test passes. Names: trimmed
3-30 Unicode characters; email: trim/lowercase <=254 and unique; password: 15-128,
uppercase/digit/symbol, no trimming. Approved scrypt N=131072/r=8/p=1, salt16/key64,
maxmem256MiB, two active operations and 503 when busy. Account concurrency is optimistic,
three attempts, retryable409; no SMTP I/O in transactions. Keep secrets/private files
unserved. Tests require dedicated rebuild databases. No production upgrade, deployment
or push. Implement inline with failing behavioral tests before new production code.

## Review focus

- Optimistic conflicts must not dispatch mail or lose failed-code attempts.
- Late SMTP completion must not update a replacement challenge.
- Concurrent provider/email collisions must not link or verify another account.
- Shared Trip authentication must deny the old public seed token and retain membership checks.
- New-main schema upgrades must preserve Trip/user data and roll back on failure.

## Task 1: Shared setup, crypto and additive persistence (T003)

Files: apps/api/src/accounts/{policy,passwords,repository}.ts;
apps/api/migrations/002_accounts.sql; scripts/migrate.cjs; test/accounts-foundation.spec.ts.
Consumes existing Database.transaction. Produces AccountPolicy, Passwords.hash/verify,
AccountsRepository and migrate history. US001 owns shared setup once; US002 consumes it.

- [x] Write tests for name/password boundaries, role/unknown-field denial, normalization,
  salted parameterized hashes, malformed hashes, two-operation capacity and migration replay/rollback.
- [x] Run `npm test -w @vivu/api -- accounts-foundation`; expect failures for missing rebuilt behavior.
- [x] Implement reviewed primitives and migration; preserve existing users/trips and reject
  normalized duplicate upgrades safely. No existing local database is reset.
- [x] Rerun tests; expect pass, then build and existing Trip suite; expected exit0.

## Task 2: Registration and verification lifecycle (T090, T091)

Files: accounts/{registration,verification,mail,rate-limit,controller}.ts;
test/accounts-registration.spec.ts. Produces register, issue/resend, verify and options.
Mailer interface send({email,code,expiresAt}):Promise<void>; injected for test fixtures.

- [x] Write real-DB tests covering US001-AC01 through AC10: duplicate races, invalid fields,
  no session, failed/late delivery, exact-once verification, attempts, expiry, replay,
  cooldown, rolling-hour quota, concurrent resends and three-conflict409 with no mail.
- [x] Run targeted tests and observe expected failures, then implement registration
  transactions and email-keyed expected-version CAS with complete rollback/retry.
  Send only after reservation commit; finalize matching pending challenge atomically.
- [x] Rerun targeted/full suites; expect pass. Test real Gmail adapter configuration/failure
  without contacting real recipients. Preview is private and development-only.

## Task 3: Registration UI and evidence (T004, T092, T005)

Files: apps/web/src/accounts/{AccountCard,api}.tsx; styles; browser tests; feature docs.
Consumes API contract and shared shell; US002 adds sign-in states.

- [x] Write browser scenarios for fields, duplicate/network errors, loading/duplicate
  submission, verification/resend, failed delivery recovery, keyboard and mobile states.
- [x] Run new cases; expect failure. Build Figma-directed card and verify them to green.
- [x] Run build, all API/Trip/browser tests, doc validation and diff check; record fresh
  source hash and every US001-AC outcome. Mark completion only with actual evidence.

## Approved email-first revision (24 November 2026)

Task2 now starts with email only; migration003 adds signup_states, signup_dispatches
and hashed, expiring signup_proofs. Verify consumes a code into an HttpOnly proof;
final registration consumes proof and inserts verified User atomically, without session.
Task3 renders email -> code -> credentials -> explicit login. Preserve stable AC IDs.
Tests must prove no pre-verification User/password, proof expiry/email binding/replay,
independent-proof duplicate races, atomic rollback and unchanged existing credentials.
This is the user's approved revision, not an unapproved password-confirmation variant.

Validation: see [fresh acceptance evidence](../acceptance-evidence.md). Live Gmail/Google and remote CI remain explicitly Pending/Not Run.

Existing-email correction: US001-AC02 now requires409 EMAIL_EXISTS before code entry,
not a generic success. Test existing password/Google/legacy identities, normalization,
zero code/proof/delivery mutation, unchanged credentials and stale-screen UI recovery.
This directly implements the user's24November2026 report; other approved policies remain.

## Approved domain validation follow-up

For US001-AC05/AC07/AC10, validate DNS before real-mail challenge reservation, outside
the transaction. Handle null MX and implicit A/AAAA routing, distinguish permanent
invalid routes from temporary DNS failures, and preserve previous codes on failure.
Test resolver fixtures, isolated database side effects and browser email correction.
Retain offline preview and never label domain success as mailbox existence.
