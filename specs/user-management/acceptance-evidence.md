# US001-US002 fresh rebuild acceptance evidence

## Current schema-generated Drizzle migrations, 24 November 2026

Pulled and integrated current main `6362978`, including PR22's migration and TripDay
fixes, on the login branch. Source build SHA-256: `b8c1cbd2185712e5db140b1a9e5f90937338806209878bb9985a15d85360f44a`.

User clarified that account table creation must follow the same pgTable and
Drizzle Kit generation workflow as CRUD. Regenerated the account and email-first
DDL through drizzle-kit generate from the actual src/db/schema.ts definitions.
The first staged export contains the11 core/account tables; the second uses all14
tables. Generated CREATE TABLE / ALTER TABLE, checks, keys and indexes replace
copied business-schema SQL. Only normalization, old-session revocation and deferred
identity triggers are custom SQL. Original main migration and legacy audit SQL are
unchanged. Normal generation reports no schema differences.

The earlier unpublished copied-SQL journal hashes have a fixed exact-source and
exact-target transition, avoiding replay and preserving registered users/current
sessions. The new regression failed on the old hash before this compatibility step
and passes afterward. Fresh review verified the fixed hash pairs, unchanged schema
constraints and no additional important correctness or safety issues.

Final results:13 API suites/107 tests Pass;1 web unit test Pass;16 browser cases
Pass; both builds/typechecks, zero-warning lint, full formatting, documentation
validator and its regression Pass. Targeted account/main migration/CRUD suite:
32 tests Pass. Documentation:119 Markdown files,17 stories,116 scenarios,8 contracts.
Logs: .local/pr18-review/generated-ddl-all-tests.log, generated-ddl-build.log and
generated-ddl-browser.log. Generation artifacts are private local test artifacts.
No real account database or private.env was changed; remote CI not executed and
these local corrections are not pushed.


## Previous ORM runner integration checkpoint, 24 November 2026

Integrated main: `d74121b6ac69c02cebe5137f3b17b004bd351411` on the existing login branch.
Current source build SHA-256: `50fa3d4d4595955dd21877a5bf60d49dc040e656be7f20d14cd3dff70a046b80`.

Native Drizzle migration execution now owns the14-table account/Trip schema and
standard journal. Legacy ledger adoption verifies checksums and imports only
already-applied versions. The transition regression was RED before implementation
(no Drizzle journal), then GREEN with identical registered-user and live-session
rows after migration and replay. Native-main core upgrades, checksum rejection,
concurrent initialization, rollback, legacy collision and newline-equivalence tests
also pass. No existing real account database was upgraded during validation.

Main merge preserves real account authorization, the Figma UI, private-file denial
and existing raw account transactions while Trip ORM operations use ormTransaction.
The real account App is exported for Vitest. Main CI and account acceptance now run
in one ci.yml; duplicate accounts.yml is removed. Main formatting, lint and web tests
are retained alongside browser, migration replay, safe seed and validator regressions.

| Check | Actual result |
|---|---|
| npm run build | Exit0; both workspaces |
| npm run typecheck | Exit0; both workspaces |
| npm run lint | Exit0; no errors or warnings |
| npm run format:check | Exit0; all matched files conform |
| npm test | Exit0;12 API suites/94 tests plus1 web test |
| npm run test:e2e | Exit0;16 browser cases |
| npm run db:generate -w @vivu/api | Exit0; no schema changes |
| Python validator regression | Exit0;1 test |
| Documentation validator | Exit0;118 Markdown files,17 stories,116 scenarios,8 contracts |

Fresh independent review: no additional important findings. Optional extra assertion
for zero native-journal rows after injected rollback is deferred as test hardening;
application-DDL rollback and correct journal/replay counts are already exercised.
Logs: .local/pr18-review/account-orm-tests.log, account-orm-build.log,
account-orm-browser.log and account-orm-format-check.log. Native provider boundaries
remain unchanged: preview/fake transports only in CI/tests; no real emails dispatched.
The original SQL audit files and private.env were preserved. Remote CI has not run
for this local integration, and this update has not been pushed.

## Original rebuild checkpoint (historical)

Date: 24 November 2026 (Asia/Saigon).
Baseline commit: d2aa072c61892261c700e7b89c17c19babb78594.
Source build SHA-256: `7e0e28bc911ad6c2e6a5c5b864a97740b9fb21e84f4e79902fabbecfb13ab004`.
Build identifies the source, tests, assets and configuration independently of commit
boundaries; commit IDs identify the subsequently published history. No old runtime/test evidence was reused. Final independent
review findings were resolved in one tested fix pass; live-provider activation remains Pending as described below.

## Environment and actual commands

Windows; Node24.22.1; npm10.8.3; Python3.13.3; native PostgreSQL18.6 on a new
loopback cluster. Dedicated vivu_rebuild/vivu_rebuild_test/vivu_rebuild_browser.
The original .env and old clusters/databases were preserved. Tests used no live
mail recipient or Google consent. PostgreSQL16 CI is configured but not executed here.

| Command/check | Actual result |
|---|---|
| npm ci --cache .npm-cache --no-audit --no-fund | Exit0; clean final locked install,1098 packages; existing transitive deprecation warnings |
| npm run build | Exit0; both workspace builds passed after clean install |
| npm run db:migrate, twice | Exit0 both; fresh app database applied then replayed without changes |
| npm run db:seed | Exit0; empty seed creates no credentials/demo token |
| npm test | Exit0;11 suites,71 tests passed; existing6 Trip tests included |
| npm run test:e2e | Exit0 after clean install/build;12 browser cases passed |
| python tools/test_validate_docs.py | Exit0; completed tasks require build/command/criterion evidence; missing/unidentified evidence rejected |
| python tools/validate_docs.py | Exit0;117 Markdown files,17 stories,116 scenarios,8 contracts including the revised email-first scenarios |
| git diff --check | Exit0 |
| Preserved Trip migration/service/DTO diff against main | Empty; business behavior unchanged |
| Private configuration/artifact ignore check | .env,.env.rebuild,.local and test-results are ignored |

Logs are ignored local artifacts: .local/account-rebuild/npm-ci.log, build.log,
api-test.log and browser-test.log. Browser screenshots are under test-results;
login/email/verification at1440x900, credentials at1280px and mobile at390x844 were inspected. Layout
has no horizontal overflow; mobile content scrolls vertically. This is fresh visual
inspection, not a claim of fresh Figma access or exact pixel parity.

## Criterion outcomes

| Criterion | Actual outcome | Evidence |
|---|---|---|
| US001-AC01 | Pass | registration/policy/crypto: email-bound expiring proof consumed atomically with verified User/salted credential |
| US001-AC02 | Pass | existing normalized email rejected before code reservation/delivery or UI advancement; final unique conflict leaves one account |
| US001-AC03 | Pass | Admin role field rejected before account/session creation |
| US001-AC04 | Pass | Provider and Trip permission role injection rejected |
| US001-AC05 | Pass | invalid name/email/password and unknown fields create no account/session |
| US001-AC06 | Pass | independent email proofs race to one success and one409; reused proof succeeds once |
| US001-AC07 | Pass locally; live Gmail Pending | email challenge before User/password, adapter dispatch and HttpOnly signup proof; no session; private preview and simulated Gmail transport |
| US001-AC08 | Pass | wrong/expired/exhausted/undelivered/replayed proofs rejected; concurrent valid consumption succeeds once |
| US001-AC09 | Pass | concurrent resend, 60-second cooldown, trailing-hour quota, obsolete-code invalidation and three-attempt conflict rollback |
| US001-AC10 | Pass locally; live Gmail Pending | failed delivery creates no User/password; resend recovers; late success/failure cannot modify replacement |
| US002-AC01 | Pass | verified password login, opaque hashed session and profile across API instances |
| US002-AC02 | Pass | invalid credentials create no session |
| US002-AC03 | Pass | current logout revokes across API instances; browser retry after network failure succeeds |
| US002-AC04 | Pass | profile role escalation denied, including Trip role names |
| US002-AC05 | Pass | missing/invalid/expired/revoked session denied; old public demo token denied |
| US002-AC06 | Pass | trimmed name-only update persists; email/hash/role unchanged |
| US002-AC07 | Pass | wrong password and nonexistent email have identical public credential error |
| US002-AC08 | Pass | correct unverified password denied without session; verified browser journey succeeds |
| US002-AC09 | Pass with local provider fixtures; live Google Pending | real signed-token verification, issuer/audience/expiry/signature/nonce/email negatives, state/binding/expiry/replay, stable subject and concurrent creation |
| US002-AC10 | Pass | matching password-account email cannot auto-link, verify or create a takeover session |

API source tests: apps/api/test/accounts-foundation.spec.ts, accounts-migrations.spec.ts,
accounts-registration.spec.ts, accounts-sessions.spec.ts, accounts-google.spec.ts,
accounts-mail.spec.ts, accounts-rate-limit.spec.ts and accounts-http.spec.ts.
Integrated journeys: tests/browser/accounts.spec.ts. Existing Trip unit coverage:
apps/api/test/trips.service.spec.ts. Each local pass above is a software fixture or
real-database/browser outcome, not certification of a remote provider/deployment.

## Additional checks

Passed: migration replay; prior-user/Trip preservation and revocation of old unproved
sessions; normalized-email collision rollback; injected DDL/ledger rollback; explicit
existing-database upgrade refusal; deferred Google identity invariant; optimistic
retry exhaustion without partial dispatch; cookie HttpOnly/lifetime and multiple
sessions; atomic rotation commit-failure rollback; profile allowlists; CSRF; canonical
quotas and spoofed forwarded headers; source/private-file denial in Vite and built
server; malformed/oversized JSON sanitized without reflecting password material;
email/code/credentials/login/Trip-create/reload/logout with failed-logout retry recovery.

## External boundaries

Live Gmail: SMTP connection/authentication passed on 24 November 2026 after the
owner configured an App Password and selected MAIL_MODE=gmail. The diagnostic used
Nodemailer verify() and sent no message. Recipient inbox receipt and successful live
code verification have not been independently observed, so inbox acceptance remains
Pending. Automated tests continue using preview/fake transports. Credentials remain
only in ignored local configuration.

Live Google consent: Pending; Google client ID/secret are not configured locally.
Signature tests use locally signed tokens and real library verification with local
certificate fixtures; state/callback tests use injected providers. No live Google
login or consent is claimed. Follow [provider setup](gmail-setup.md).

Remote GitHub Actions/PostgreSQL16 and deployment: Not Run. Workflow exists; the user authorized a feature-branch push. No
merge, deployment or production database migration was requested/performed. Local
PostgreSQL18 outcomes do not certify a PostgreSQL16 remote run.

## Independent review fix evidence

- Email-first signup supersedes pending-password activation. Real-DB tests prove no
  pre-final User/password/session, code attempts/expiry/replay, ten-minute email-bound
  proof expiry/replay, independent-proof duplicate races and rollback of consumption
  when unique insertion fails. Browser journey follows the new ordering.
- Google subject/email-read interleaving failed deterministically before removal of
  the redundant email precheck; the same test now resolves the winning subject.
- Unrelated callback previously cleared the shared binding cookie. State-specific
  cookies now clear only after valid consumption; HTTP jar tests pass for stale/new flows.
- CRLF legacy checksum replay failed before canonicalization; LF/CRLF equivalent
  replay now preserves applied_at, while semantic edits still fail and roll back.
- Mail/migration temporary fixtures now use guarded OS temporary directories, so
  clean checkouts do not require an ignored .local parent; setup failure closes pools.
- Malformed/oversized requests previously bypassed failed-request quotas; tests now
  prove shared alias accounting before JSON parsing, exactly once per request.
- Known database outages return sanitized503 while programming exceptions retain500,
  both in handlers and quota middleware. Failed logout does not clear its cookie.
- Replacement-delivery recovery, unknown callback keys and verification recovery
  each had failing browser regressions before correction. PKCE tests now compare the
  actual exchanged verifier's SHA256/S256 challenge and consumed-flow nonce.

Runtime regression failures were observed before their fixes. The fixture-parent
correction was identified by review/inspection and verified using OS temporary paths;
a separate pre-fix fresh-checkout failure was not captured. A concurrent-test monitor
was corrected to observe only the caller's asynchronous transaction; global database
activity could otherwise misclassify another request as mail/provider I/O in a transaction.
The final full suites passed after that correction. No review findings remain deferred.

## Implementation rulings and limits

1. Keep the requested existing issue branch, rather than a separate worktree: matches
   the requested reset/continue workflow; edits therefore share that local checkout.
2. Use an ignored Windows-local ledger in place of Bash helpers: same evidence gates;
   skill helper automation itself is not certified on Windows.
3. Adopt pulled main's workspaces/PostgreSQL16 Compose: avoids incompatible layouts;
   local PostgreSQL18 validation still leaves remote PostgreSQL16 execution unverified.
4. Preserve Trip business/locking behavior and compatible real Bearer sessions while
   replacing public demo credentials: existing API clients retain their real-session
   route, with that additional credential surface covered by ambiguity/guard checks.
5. Reuse only the source photo: runtime/tests are fresh; exact Figma pixel parity is
   not certified by the independent local visual inspection.

Legacy credential recovery, password reset, a separate settings screen and deployment
proxy configuration remain outside this increment, as recorded in the design boundaries.
The user subsequently authorized focused commits and a push of the existing feature
branch. This publishes the account rebuild for review; it does not merge or deploy it.

Local preview smoke: UI GET / and proxied GET /api/v1/auth/options returned200;
options reported googleEnabled:false and emailPreview:true. API and Vite are running
at http://127.0.0.1:3000 and http://127.0.0.1:5173 respectively, on the dedicated
rebuild application database. This was a read-only check; no live mail was dispatched.

## Publishing validation

The owner requested focused commits with descriptions and a feature-branch push.
Fresh pre-push checks rerun the build, API/browser suites, Python validator regression,
structural documentation checks and whitespace validation. The first browser startup
attempt overlapped the rebuild of dist and reported ERR_MODULE_NOT_FOUND; the check
was rerun after the build completed. Local credentials were compared against all
publishable source files without printing values: zero matches. Ignored configuration,
databases, mail previews, screenshots and local logs are excluded from the commits.

Staged whitespace validation removed one extra blank line at the end of verification.ts;
the identified source above includes that formatting-only correction.

## Single-file local configuration revision

User requested consolidation on 24 November 2026. Local settings were merged into
one ignored root .env, with all13 effective values verified unchanged before removing
.env.rebuild. Updated API/CLI loaders, initializer, Playwright configuration and browser
fixtures. Four new subprocess tests failed before the change and passed afterward:
API and CLI ignore the obsolete file, terminal exports win, initialization preserves
an existing .env, and browser configuration uses its dedicated database from .env.
Historical preservation/preview statements above describe the earlier rebuild run;
the consolidated file now carries the existing real Gmail settings and database URLs.

Single-env validation: build Exit0; API10 suites/63 tests Pass; browser8 cases Pass;
Python validator regression and documentation checks Pass; whitespace check Pass.
The .env consolidation preserves the existing database targets and account data.
At the single-env checkpoint these source/documentation changes remained local.
The owner subsequently requested publishing the remaining changes while preserving
the actual ignored .env; see the publishing follow-up below.

## Current main integration, 24 November 2026

Fetched origin/main249ed643db7f2cda12fc079c3e3c754408d42091 and fast-forwarded local
main. Feature integration required resolving content conflicts in package-lock.json
and apps/api/src/http-error.filter.ts. Lockfile resolution matches the merged manifests
without changing account dependency choices. Preserve account error contracts and
main server diagnostics, logging only request metadata with a correlated requestId;
never raw exception details, credentials or OAuth query strings. A failing logging
regression now passes. Main Trip fixes and build exclusions are retained.

Main retired AGENT.md, so root discovery/private-path handling now follows AGENTS.md.
The prior root finder failed against the merged tree before correction. Main's build
now emits dist/main.js; the browser launcher's old path failed with ERR_MODULE_NOT_FOUND.
Updated both production and browser launchers. Combined source passed both builds,
11 API suites/67 tests,8 browser cases, docs checks and the compiled production startup
HTTP200 check. No provider message was sent by these validations.

Local single-env changes were stashed then restored. Their root-marker fixture was
updated to match main. Existing editor preferences are retained alongside main's
settings. The private .env checksum was unchanged. Main integration and its launcher fix were then pushed at the owner's request.
The restored single-env/editor changes remained local until the publishing follow-up.
No deployment or production database upgrade was performed.

## Single-env publishing follow-up

The owner clarified that the remaining12 changed files should be included in the
feature-branch publication while keeping the actual .env local. Publish configuration
loaders, initializer, browser fixtures, subprocess regression tests and documentation
in focused commits; preserve the existing TypeScript editor settings and include the
restored Python editor preferences separately. The real .env is ignored, unchanged
and excluded from all commits. The identified source matches the build and67 API/8
browser test results above. Repeat configuration and documentation checks before
publication, and verify the remote commit plus clean working tree afterward.

## Figma account screen alignment, 24 November 2026

User explicitly selected login/signup for the current account feature. Read exact
Figma file gtDCIwVgmYKBV4n7dkmb7D frames51:354(A5 Sign In) and51:448(A6 Sign Up)
through the connected design-to-code integration, including high-fidelity context,
reference screenshots, dimensions and asset URLs. Group/Expenses remains out of scope.
See [visual design](figma-account-ui-design.md) and [plan](figma-account-ui-plan.md).

At1440x900 the left panel is620px; login card x804/y202/width452; signup card
x792/y167/width476. Automated checks verify those bounds,30px/700 headings, Google
above email, loaded native-size SVGs and no horizontal overflow. Downloaded original
SVGs unchanged. The640x896 photo is byte-identical to the existing local JPEG, reused
without modification. No temporary Figma URL or full-screen render is a runtime asset.
Fonts reuse installed Playfair Display and Plus Jakarta Sans, with the missing700
Playfair weight imported. AuthBrand owns only the original editorial/photo treatment;
AccountCard retains existing state, requests, errors, verification and session actions.

Actual final results: both workspace builds Exit0; API11 suites/67 tests Pass;
browser11 cases Pass; Python validator regression and docs checks Pass; diff whitespace
Pass. Screenshot inspection:1440x900 login/email-entry,1280px final credentials,
390px login and360px short-phone signup. UI adapts to1100x640 without horizontal
clipping. The real signup->code->credentials->login->Trip->reload->logout journey
still passes, including failed logout recovery and the unchanged700px Trip styling.

The fresh review found one Important scope regression: signed-in Trip mobile rules
had moved from620px to760px. A real browser regression first failed (43px heading
instead of49px at700px), then passed after restoring those rules to620px. Shared
signed-in and620px styles are byte-for-byte equivalent to the prior version. All
Important findings are resolved; no redundant re-review was requested.

Deferred minor: explicitly assert each required asset filename in future tests, in
addition to current asset count/load/native-size checks. The actual current assets,
imports, layer slots and rendered geometry were checked individually and are present.

Intentional differences from static Figma: approved email-first sequence and dynamic
empty/typed fields; display name rather than legal full-name semantics;15-128 password
policy with uppercase/digit/symbol and requirement-completion meter; unchecked
Remember me default; real Google-disabled notice; retained verification recovery.
No legal consent flow or policy URLs were fabricated. Password reset remains visibly
disabled and terms acceptance remains out of scope. Do not claim whole-screen pixel
identity across these deliberate behavior/state adaptations.

Rulings: continue in the established current feature checkout (edits share it); retain
approved legal/reset boundaries (visual reference actions are unavailable rather than
inventing backend/legal features). These choices carry the same previously documented
feature limits. No backend source, account data or private environment was changed.
The Figma UI follow-up is local, uncommitted and unpushed for review.

## Existing-email signup rejection, 24 November 2026

The user reported that an already registered email advanced to Check your inbox and
explicitly required preventing that transition. Root cause: the service returned the
same200 acknowledgment for an existing identity after skipping delivery; the UI
therefore treated it as an accepted code request. This policy is now superseded by
explicit409 EMAIL_EXISTS at signup start, resend and stale code verification.

Added a shared duplicate-email error with inline email guidance. Before any challenge,
proof or delivery mutation, reject existing normalized password,Google and legacy
accounts. Final registration retains unique-email arbitration and the same public
error. The browser stays on,or returns to,email entry, clears the obsolete code and
password, and keeps the email available for Sign In. Login error policy is unchanged.
No existing account credentials,verification state or sessions are modified.

Observed API regressions RED before implementation: existing normalized account
requests incorrectly resolved200, including all three credential types. After the
fix, targeted API suites28/28Pass. The stale-screen browser regression also failed
before the new recovery branch and passes afterward. The integrated real-browser
journey now registers/verifies/logs out,then retries its same email and verifies the
UI never shows code entry. Code/proof/dispatch/session counts and stored credentials
remain unchanged for rejected service requests.

Fresh final validation: both builds Exit0; API11 suites/71 tests Pass; browser12
cases Pass; Python validator regression and documentation checks Pass; whitespace
Pass. Read-only local lookup confirmed the screenshot's account exists and is
verified. The running real API returned409 EMAIL_EXISTS for that email; this rejected
request dispatched no email. The existing account and private.env were not changed.
This follow-up remains local,uncommitted and unpushed alongside the Figma UI changes.

## Pre-send domain check, 24 November 2026

User approved permanent domain rejection and retry on temporary DNS failure.
Source fingerprint: `3044dc9dd677dcbb97994ea38139f4e23170244cd2c94003d30044807193f74f`.
Gmail mode checks MX hosts or implicit A/AAAA routing before reservation, outside
transactions. Offline preview remains offline. Invalid routes return400 with email
guidance; uncertain DNS returns503. Neither creates state or sends a code.
Existing email rejection precedes DNS, and previous codes survive failed resends.

Observed RED: ten domain-policy cases accepted invalid/uncertain routes before the
checker implementation; service guards initially dispatched instead of rejecting;
browser resend initially remained on code entry after an invalid-domain response.
The first full API run exposed HTTP fixtures still using real DNS; injected a separate
DNS policy so provider-fixture tests remain offline without weakening real-mail mode.

Final results: both workspace builds Exit0; API12 suites/90 tests Pass; browser15
cases Pass; validator regression Pass; documentation and whitespace checks Pass.
Local logs: `.local/account-figma/domain-build.log`, `domain-api.log` and
`domain-browser.log`. DNS-only smoke checks rejected `vivu-domain-check.invalid`
and null-MX `example.com`, and accepted the route for `gmail.com`; no email was sent.
The normal Node VM-module and Playwright environment warnings remain non-failing.
Domain acceptance is not a mailbox-existence claim. No private.env changes, new
provider credentials, commits or pushes were made.

## User-requested publication checks, 24 November 2026

The user subsequently authorized pushing the accumulated account changes. Fresh
pre-commit verification used the same source fingerprint recorded above: builds
Exit0, API12 suites/90 tests Pass, browser15 cases Pass, documentation validator
Pass and whitespace checks Pass. Logs are `.local/account-figma/push-build.log`,
`push-api.log` and `push-browser.log`. Earlier local/uncommitted statements describe
their checkpoint before this publication request. The private.env remains ignored.

## Verification input UX follow-up, 24 November 2026

User requested a read-only email on the code-entry screen and no zero placeholder.
The email remains readable/selectable but cannot be edited during verification or
credential entry. Change email returns to editable email entry, from which a new
code must be requested. Login's Verify an email action now enters that same email
request step, avoiding an empty locked field. The code starts empty without any
placeholder; numeric input and one-time-code autofill remain enabled.

Source fingerprint: `6d73da759e033f5533ca73a98f37368a8f41f77fc34907ce0422c6f05f6ccc29`.
Observed browser regressions RED before the fix for locked email and recovery routing.
After the fix, both workspace builds Exit0; browser16 cases Pass; API12 suites/90
tests Pass; documentation and whitespace checks Pass. Logs are in
`.local/account-figma/locked-email-build.log`, `locked-email-browser.log` and
`locked-email-api.log`. No backend behavior or private.env changes. This follow-up
was verified locally; the user subsequently authorized committing and pushing it.


## PR19 review fixes — 30 November 2026

Review fixes on the account branch were verified locally before commit and push using a new
disposable PostgreSQL18 cluster; the existing root .env and account databases were
preserved. All six requested changes are implemented. The consolidated account
migration targets main's unchanged baseline; unpublished account migration histories
need owner-controlled reconciliation rather than automatic hash substitution.

- `npm run verify`: documentation validation, lint, typechecks, 13 API suites with
  114 tests, and four web tests passed with TEST_DATABASE_URL configured.
- `npm test -w @vivu/api -- --silent` with an empty TEST_DATABASE_URL: 40 tests
  passed and 74 database cases skipped, including the main migration suite.
- `npm run build` passed for API and web. All 16 Playwright cases passed, including
  editing the display name, reloading the saved value, and mobile editor layout.
- `npm run db:migrate` against a fresh database named vivu passed twice.
  `npm run db:generate` reported no remaining schema changes: 12 active tables.
- New bodyless/Bearer HTTP tests failed with 403 against the original middleware,
  then passed after restoring the fix. Authentication tests cover valid Bearer
  reads/writes, conflicting credentials, and passwordless Google login error parity.
- `npm run format:check` flags CRLF endings in 40 untouched checkout files; their
  contents match HEAD after newline normalization. Modified code passes formatting.

The user subsequently authorized committing and pushing these fixes. No remote CI,
deployment, live email or live Google sign-in was performed during local verification.


## Issue #93 regression (30 December 2026)

Baseline PR commit `33c0c0a` passed full GitHub Actions CI (`52771488188`, Ubuntu/PostgreSQL 16, CI build SHA-256 `b863586457c3c2f178fb789ec2ff9e7c1e4d76c265c5c05cee8e86ceaddbecfa`), including `npm run test:e2e` (40 Playwright Chromium cases) and `node tools/verify-ci-tests.cjs` (356 API + 123 web tests, zero skipped). Author's local Windows run (`Node 22.22.3`, PostgreSQL 18.6) recorded Windows-checkout SHA-256 `3e9b68fb6e9c86fd3cdb2e907303e0b1e2fd7809e702ee864213025f8c1eef88`.

PR #96 review follow-up & `origin/main` (`cbce7b0`) sync verification (Linux, Node `v26.13.0`, without local PostgreSQL). Source build SHA-256: `a6d364d620c18cc3b6b71266163db754552d8b48d01e7eaa5b3ee45d9461f02f`.

| Command/check | Actual result |
|---|---|
| `npm run format:check` | Exit0; all matched files conform (including merged `futureFeature.ts`) |
| `npm run verify` (`validate_docs.py`, `lint`, `typecheck`, `test`) | Exit0; 179 active scenarios validated, lint/typecheck clean, 20 web test files / 129 tests passed (`Profile.spec.tsx` 3, `provider-profile.spec.tsx` 2, `ProviderServicesPanel.spec.tsx` 5); API unit tests 185 passed / 171 DB-backed skipped (`TEST_DATABASE_URL` unset locally) |
| `npm run build -w @vivu/web` | Exit0 |
| `python3 tools/test_validate_docs.py` | Exit0; 4 tests passed |
| `npm run test:e2e` (updated `create-trip.spec.ts` assertions) | Pending CI run after push (no local PostgreSQL in review workspace; baseline `33c0c0a` passed 40/40 in CI run `52771488188`) |

| Scenario | Outcome | Evidence |
|---|---|---|
| US002-AC11 | Pass | `Profile.spec.tsx` (3 cases) verifies fixed `VND (₫)`, removal of unsupported controls/Sprint 3 notices, invalid and blocked `localStorage` fallback with zero writes, browser persistence across remount, and live shared language sync across `PlannerHeader`, `Profile`, `ProviderProfileForm`, and `ProviderServicesPanel` without `/me` or mutating requests. `provider-profile.spec.tsx` (2 cases) and `ProviderServicesPanel.spec.tsx` (5 cases) retain provider and 401 session-expiry coverage. `tests/browser/create-trip.spec.ts` asserts reload persistence, header toggle, and translated `ProviderProfileForm` heading (re-execution pending CI). |
