# US002 login and session implementation plan

> **For agentic workers:** Use superpowers:executing-plans; user approved planning and implementation together.

**Goal:** Authenticate verified password/Google identities and supply revocable sessions to the existing app.
**Architecture:** Reuse US001 crypto/repositories and existing Database. Session service
backs both account profiles and Trip SessionGuard. Browser tokens remain HttpOnly.
**Tech Stack:** New main's NestJS/React/Vite/PostgreSQL workspaces and official Google verifier.
**Spec:** [US002](spec.md), [design](../rebuild-design.md).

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

## Task 1: Sessions and profile integration (T006)

Files: accounts/{sessions,controller}.ts; src/auth.ts; test/accounts-sessions.spec.ts.
Consumes US001 User/Passwords/Database. Produces login/current/logout/updateName;
SessionGuard resolves cookie/compatible Bearer sessions and enforces verified principal.

- [x] Write tests for US002-AC01 through AC08, generic wrong/nonexistent errors, correct
  unverified denial, missing/expired/revoked tokens, name-only writes, two instances,
  multiple devices, remembered/nonremembered expiry and atomic rotation rollback.
- [x] Run targeted suite; expect missing-behavior failures. Implement transactionally
  created/revoked token hashes, verified guard, current-only logout and strict profile fields.
- [x] Rerun targeted and Trip suites; expect pass. Prove old seed token cannot bypass login.

## Task 2: Google identity (T093, T094)

Files: accounts/{google,controller}.ts; test/accounts-google.spec.ts.
Consumes sessions and User repository. Google adapter provides authorization URL and
exchange(code,verifier,nonce) -> verified subject/email/name via official token validation.

- [x] Write US002-AC09/AC10 tests for stable subject, claims/signature, browser binding,
  nonce/state/expiry/replay, password collision and concurrent identity creation.
- [x] Run suite; expect missing-behavior failures. Implement one-use browser-bound flow,
  encrypted verifier, network exchange outside transaction and safe constraint arbitration.
- [x] Rerun targeted/full suites; expect pass. Simulated tokens/adapters are not live Google evidence.

## Task 3: Browser authentication and Trip continuity (T007, T095, T008)

Files: apps/web/src/accounts and main.tsx; API bootstrap/proxy; browser tests and CI.
Consumes account API. Retains Trip CRUD UI after real sign-in; removes public token fallback.

- [x] Write browser login/restore/logout, errors, Google-disabled/callback, CSRF/private
  file denial and register-to-Trip-create journeys. Run new tests; expect failures.
- [x] Implement login/session shell and same-origin cookie requests with request header;
  preserve Trip membership and confirmation/version behavior. Verify responsive/focus states.
- [x] Run build, API/Trip/browser suites, doc validator, source fingerprint and diff check.
  Record every US002-AC outcome plus blocked live-provider checks truthfully.

Validation: see [fresh acceptance evidence](../acceptance-evidence.md). Live Gmail/Google and remote CI remain explicitly Pending/Not Run.

## Task 4: Profile preferences alignment — Issue #93 (T096, US002-AC11)

Files: `apps/web/src/trips/{Profile,PlannerHeader,FeatureNotice}.tsx`, `futureFeature.ts`, `navigation.css`; `apps/web/test/Profile.spec.tsx`; `tests/browser/create-trip.spec.ts`.

- [x] Wire `Profile` and `PlannerHeader` to `I18nProvider` (`vivu.language`) and pass the selected language to both `ProviderProfileForm` and `ProviderServicesPanel`.
- [x] Display `VND (₫)` as a fixed value, remove unsupported preference/notification controls and Sprint 3 placeholder notices, and keep `PATCH /me` limited to display name updates.
- [x] Verify persistence, invalid/unavailable storage, header-to-profile-to-provider sync, zero account writes, and reload behavior in unit and browser tests.
