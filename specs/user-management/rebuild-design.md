# Account rebuild design and approval record

Date: 24 November 2026 (Asia/Saigon). Owner: user.
Status: Approved by user; implementation authorized. Reconciled with main d2aa072 on 24 November 2026.

## Fresh baseline

The user explicitly approved discarding 17 tracked-file edits and deleting 49
untracked account files without a new backup. The feature branch was reset to local
main at cdb39394d7bfb880488a49933768d1cc25a27333. A subsequent Git status was clean.
Credentials, databases and ignored local files were preserved. The prior proposal
and its inferred approvals are not implementation authority for this fresh design.

## Current approval interaction

The user initially required permission for every technical decision, then clarified:
do not ask again about technologies already mentioned in documents, such as Vite
or the stack; ask about system-design choices, such as race-condition handling.
Use documented tooling and make routine implementation choices without repeated
approval prompts. Present unresolved system-design decisions using an in-chat
approval prompt and keep the turn open while waiting. Approval,
rejection and requests for reasoning/documents must remain distinct. A preselected
option, silence or a question is not approval. Preserve actual approvals across
turns; do not ask again unless the proposed decision changes.

## Confirmed scope

Freshly implement registration, password login/session management, Gmail-delivered
email verification and Google sign-in. Public registration creates Travelers;
account roles are separate from Trip permissions. Keep one story per spec.md;
extend the US001/US002 scenarios before implementing the confirmed extensions.
Do not inherit historical implementation or test results.

## Intent, boundaries and selected approach

Deliver a fresh, persistent account flow a Traveler can verify email, register, sign into,
reload and sign out of. US001 owns registration/mailbox verification; US002 owns
password/Google authentication, sessions and name-only profile updates. Existing
GET/PATCH /me remain protected; the signed-in identity and sign-out stay within the
account card. A separate settings screen, password reset, Admin provisioning,
Trips, deployment and automatic account linking are outside this increment.

The selected approach is the documented React/TypeScript UI, NestJS API and
PostgreSQL, under one browser origin. A managed identity service would delegate
credentials but introduce a new service and different persistence contracts; it
was not selected. For concurrency, the user selected optimistic version checks
and retries over explicit per-account row locking. The latter avoids retry code
but serializes writers before their state checks; the selected approach detects
conflicts at the conditional write and retries from fresh state.

Do not restore the old account implementation from ignored snapshots. Fresh code
and fresh tests must implement the approved requirements. Existing private local
configuration/databases are inputs to preserve, not test fixtures to modify.

## Components and trust boundaries

The browser submits JSON to /api/v1. NestJS controllers validate shape and delegate
to services; services coordinate business state; repositories use parameterized
PostgreSQL queries. Mail and Google providers are injected adapters so failures
and concurrency can be tested without live external accounts. Vite supplies the
development proxy; the built server serves only the built UI and API.

Routine implementation details below are agent proposals under the user's latest
instruction to stop prompting for documented technologies. They will be visible in
the consolidated design review; do not mislabel them as individually approved.

- Retain documented route names: register/login/logout, GET/PATCH /me,
  registration/start, verify-email, verification/resend, auth/options and Google start/callback.
- Strict allowlists reject supplied role fields and unknown mutation fields.
  Public creation assigns TRAVELER; account roles grant no Trip membership.
- Cookie remains HttpOnly, is SameSite=Lax and API-scoped, and requires Secure in
  production. Production startup requires HTTPS. State-changing browser requests
  require exact configured Origin, JSON and X-Vivu-Request: 1; no permissive CORS.
  Google callback instead validates its browser-bound one-use flow.
- Store versioned scrypt algorithm/parameters/salt/hash; compare safely. Apply the
  approved bounded async hashing capacity to both real and missing-user dummy paths.
  Public wrong-password and nonexistent-email errors have identical shape.
- Count password/name length as Unicode code points. Preserve passwords exactly;
  require an uppercase letter, digit and punctuation/symbol, with whitespace not
  satisfying the symbol rule. Do not add a lowercase requirement the user did not
  request. Password composition is the user's explicit change to the proposal.
- Secrets stay in ignored local configuration, never VITE_ variables, responses or
  logs. Development mail preview is explicitly labeled, private, and disabled in
  production. Automated tests never use live SMTP or Google consent.

## Persistence model

| Record | Essential invariant |
|---|---|
| User | UUID; unique normalized email; trimmed 3-30-character display name; TRAVELER/ADMIN; password hash for password identities; null for Google or preserved non-login legacy identities; email verification timestamp; verification-state version |
| Session | Only hashed 256-bit token; user FK; creation/expiry/revocation; multiple devices allowed |
| SignupState | One current challenge per email before any User exists; version; keyed code hash; expiry; wrong attempts; delivery state |
| SignupProof | Hashed 256-bit token bound to verified email; ten-minute expiry; consumed atomically with User creation |
| SignupDispatch | Timestamped dispatch reservations per email, including failures; trailing-hour quota and cooldown |
| GoogleIdentity | Unique stable Google subject linked to one User; no linking by email |
| GoogleAuthFlow | Hashed state and independent browser binding; protected temporary PKCE verifier; nonce; expiry; one-use consumption |
| AuthRateLimit | Keyed canonical route/client bucket; window and count; atomic shared enforcement under approved quota policy |

The new account database/schema is separate from preserved databases. Create additive,
ordered SQL migrations with transactional migration-ledger updates and replay safety.
Never repurpose or drop an existing account database. Existing databases are outside
automatic rebuild migration scope; inspect and plan an authorized upgrade separately
if the owner later requests one. The fresh seed creates no public Admin or passwords.

## Registration and verification flow

Email-first signup supersedes the earlier pending-User flow. POST registration/start
accepts only email. Reserve a six-digit code and timestamped delivery in email-keyed
signup state; no User or password exists yet. Read the version and history, validate
cooldown/quota, then conditionally increment the expected version. Conflicts roll back
and reread, at most three total attempts; exhaustion returns retryable409 without mail.
Wrong-code attempt accounting commits before public rejection. A correct current code
is consumed exactly once and creates a purpose-separated SHA-256 signup proof record.

Only committed reservations send email, outside transactions. Delivery finalization
matches challenge ID and pending status. Old completion cannot modify a replacement.
Failed/unfinished delivery cannot verify; resend recovers within the approved limits.

Verification sends a random 256-bit proof only through the HttpOnly, SameSite=Lax,
API-auth-scoped cookie, Secure on HTTPS, maximum ten minutes. JSON says verified:true;
no login session or User is created. Final register validates name/email/password and
checks an unexpired email-bound proof before hashing. One transaction conditionally
consumes that proof and inserts the verified password Traveler. Unique-email conflicts
roll back proof consumption as well as account insertion. Replay/expiry/email mismatch
fail; credentials never overwrite an existing account. Success clears the proof cookie.
The user must explicitly sign in afterward. Existing legacy/pending rows are preserved
without any code-only activation route or automatic credential reassignment.

## Login, profile and logout flow

Verify password using the approved scrypt settings and enforce verified-email status.
Create the replacement session and revoke only the presented previous token in the
same transaction. Failure rolls back both. Return raw token only through the cookie.
Protected reads and writes check database expiry/revocation and verified principal,
including across API instances. Name updates use the authenticated ID and accept
displayName only; email/role/password cannot change through PATCH /me.

Logout revokes the presented current session before clearing its cookie; absent or
expired cookies may be cleared idempotently. Other devices remain signed in. Fixed
approved expiries have no automatic sliding extension. No logout-all operation is added.

## Google authentication flow

Use documented server-side authorization-code/OpenID Connect flow, PKCE S256, state,
nonce and a separate HttpOnly browser-binding cookie for each state. Store hashes of state/binding
and encrypt temporary verifier material using a purpose-separated server secret.
Flows expire after ten minutes and can be consumed only once with the correct browser
binding. Clear only that consumed flow cookie; stale/unbound callbacks cannot erase
a newer flow. Consume before token exchange; never hold a transaction across provider I/O.
Validate token signature, issuer, audience, expiry, nonce and verified email using
the official verification library. Request only openid/email/profile.

Resolve a returning subject before considering its current email; do not silently
rewrite application email from a changed provider claim. New identities create a
Traveler and identity atomically. Unique subject/email constraints arbitrate races;
on a competing insert, re-resolve subject and never link a password-account email
collision. Google-created accounts have no password credential. If provider name is
outside 3-30 characters, use a valid neutral Traveler display name rather than weaken
field validation. Provider errors/cancellations redirect to the configured origin
with fixed public error values, without codes/tokens/secrets in browser URLs or logs.

## Abuse controls and failure behavior

Approved: atomically enforced PostgreSQL client/route quotas in 60-second
windows: register 5; login 10; verify 10; resend 5; Google start 10. Count failed
requests and return 429 with Retry-After; no permanent account lockout. The approved
per-account email cooldown, rolling send limit and wrong-code budget remain separate.
Equivalent accepted route spellings share the same quota group. Signup start and final
register share the register group. Charge once after origin checks and before JSON
parsing, including malformed/oversized bodies. Recognized database connection failures
return sanitized503; unexpected programming failures remain500. Failed logout preserves
the browser cookie for retry.

Use direct socket client identity by default and ignore spoofed forwarded headers.
Proxy trust requires an explicitly controlled proxy configuration; no blanket trust.
Public errors must distinguish validation, duplicate email, verification required,
temporary busy/conflict and service failure without exposing credentials or SQL.
Missing provider credentials show unavailable configuration rather than a bypass.

## UI, reproducibility and verification

Retain the previously documented Figma A5/A6 direction and account-card scope; remove
obsolete role selectors. Include registration, verification/resend, sign-in, provider
availability/error, session restoration and signed-in/sign-out states. Support
keyboard labels/focus, password visibility, loading, duplicate-submit prevention,
network recovery and responsive desktop/mobile layout. Do not claim fresh Figma
inspection or layout parity before visual checks.

Use documented tool choices and compatible pinned dependencies; record actual exact
versions in research/lockfile without another tooling permission round. Keep the
repository spec/plan/tasks workflow; do not install native Spec Kit merely to generate
documents already maintained here. No native Spec Kit execution is claimed.

Before implementation extend source-backed requirements and US001/US002 scenarios,
revise shared contract/model, and write separate story plans/unchecked task lists.
Tests must cover real-PostgreSQL duplicate insert races, optimistic conflict/retry
exhaustion, rollback/replay, code attempts/expiry/replay, rolling resend limits,
stale/failed SMTP completion, multi-device sessions and atomic rotation, profile
allowlists, CSRF/private files, provider claims/binding/replay and identity collisions.
Use dedicated rebuild API/browser databases with explicit test URLs and no fallback
to the app database. Verify browser registration-to-verification-to-login-to-reload-
to-logout, error states, accessibility and responsive layout. Capture source hash,
commands, environment and actual results. Live Gmail inbox and Google consent checks
remain separate and require owner-controlled configuration and observed evidence.

Implementation will follow test-first development after design approval. A fresh
builder review checks this consolidated design before user handoff; its questions
cannot override the user's selected optimistic concurrency or other actual decisions.

## Actual user decisions

| Decision | Actual response | Status |
|---|---|---|
| Keep React/TypeScript, NestJS and PostgreSQL | "yes pls give me notif so i can choose to approve or not next time, if i hesitate i will ask for reason and related document" | Approved; routine version selection subsequently delegated |
| Store sessions in PostgreSQL and send a random token in an HttpOnly cookie | "Approve" | Approved; token/lifetime decisions subsequently approved below |
| Include Gmail email verification and Google sign-in with registration/password login | "Include email verification and Google sign-in" | Confirmed scope; lifecycle/identity policy subsequently approved below |
| Hash passwords with scrypt and a unique random salt per password | "Approve scrypt" | Approved; strength settings approved separately below |
| scrypt N=131072, r=8, p=1, 16-byte salt and 64-byte derived hash | "Approve 128 MiB configuration" | Approved |
| Per-hash maxmem 256 MiB; at most two active hashes per API process; excess work returns temporary 503 instead of unbounded queue | "Approve this resource policy" | Approved |
| Registration password rule: 15-128 characters; allow spaces/Unicode; never trim/truncate; require uppercase, number and symbol | "require a mixture of uppercase, numbers, symbols" | User revised the proposed rule to require composition; apply that revision |
| Trim display name; require 3-30 characters. Trim/lowercase email; validate format; maximum 254 characters; normalized email unique in PostgreSQL | "display name should be ok with size of 3 to 30 characters, approve the rest" | Approved with name-length revision |
| Generate 32 cryptographically random bytes per session; raw token only in HttpOnly cookie; store SHA-256 token hash; no raw token in JSON/logs | "Approve this token policy" | Approved |
| Without remember-me: browser-session cookie, maximum 24 server hours. With remember-me: persistent cookie, maximum 30 days. No automatic extension | "Approve these lifetimes" | Approved |
| One browser origin for UI and /api/v1; development proxy; one HTTPS origin for built application | "approve and do not ask me about tech decision have been mentioned in documents like vite, tech stack or something similar. only ask me something about system design like how do i like to prevent race condition for example" | Routing approved; documented technologies need no repeated permission |
| Race handling through optimistic version checks and retries, replacing the proposed explicit per-account row-lock approach | "Prefer version checks and retries" | Approved; retry policy approved separately below |
| At most three optimistic transaction attempts per request, each rereading/revalidating state; exhausted conflicts return retryable 409 with no partial mutation or email dispatch from the failed reservation | "Approve three attempts and retryable 409" | Approved |
| Historical account-first approval (superseded by the email-first revision below); verified email required for password login; six-digit code, 10-minute expiry, five wrong attempts; resend cooldown 60 seconds, five delivery attempts per rolling hour; replacement invalidates old code; failed mail leaves recoverable pending account | "Approve this verification lifecycle" | Approved |
| Allow multiple signed-in devices; login atomically creates fresh session and revokes only the token presented by that browser; logout revokes current session only | "Approve multiple-device sessions" | Approved |
| Require verified Google email; stable Google subject identifies returning account; create Travelers; reject password-account email collisions without auto-linking or verification | "Approve this identity policy" | Approved |
| Shared PostgreSQL per-client quotas in 60-second windows: register 5, login 10, verify 10, resend 5, Google start 10; count failures; 429/Retry-After; separate account limits; no permanent lockouts | "Approve this quota design" | Approved |

## Consolidated review gate

All individually presented system-design choices have an actual user response above.
Fresh independent builder check on 24 November 2026: "nothing important left".
Routine security mechanisms and technical settings are included in the complete
design as agent proposals, consistent with the user's delegated tooling preference.

The final prompt requests approval of this complete design and permission to proceed
through separate story plans into implementation. Product code, dependency installation
and database migration have not started. Ask again only for a new/material system-design
choice or an action outside the user's authorized scope.

### Password strength review and outcome

Proposed: scrypt N=131072, r=8, p=1; 16-byte random salt; 64-byte derived hash.
The user selected "Explain and show related documents", which is not approval.
After the explanation, the user explicitly selected "Approve 128 MiB configuration";
the parameters in the preceding line are now approved.
Earlier local calibration measured 191-218 ms per sequential operation, using
non-secret fixtures. Approximate memory per active hash is 128 MiB, not a bound on
total process memory. Deployment-host measurements remain necessary; concurrency
controls were subsequently approved as recorded in the table.

[OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt)
lists this cost combination and a 64 MiB alternative N=65536, r=8, p=2.
[Node scrypt documentation](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback)
defines the parameters, approximate memory formula and random salt recommendation
of at least 16 bytes. The 64-byte derived hash is a proposal, not an OWASP mandate.
Node's default maxmem is insufficient for either proposed memory profile; the
runtime ceiling was subsequently approved as 256 MiB with two concurrent operations.

### Same-origin routing review and outcome

The user requested reasoning/documents rather than approving the proposal.
After the explanation, the user approved the routing and narrowed future prompts
to system-design choices rather than documented technologies.
Proposed browser routing: UI and /api/v1 share an origin; development proxy
forwards API calls to NestJS; built application has one HTTPS origin. The browser
entry point is shared, while frontend/backend processes can remain separate.
Illustrative ports 5173/3000 were examples rather than individually approved settings.
Vite/routine tooling and port selection were subsequently delegated by the user's
instruction to stop asking about documented technologies.

The proposed benefit is simpler session-cookie/browser request configuration;
the tradeoff is proxy/routing configuration in each environment. Separate origins
remain an alternative requiring explicit cross-origin access and credential setup.
Same-origin routing does not replace CSRF protection; the proposed protection is
specified in the consolidated components/trust-boundaries section.

References: [MDN origin definition](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy#definition_of_an_origin),
[MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS),
[Vite proxy example](https://vite.dev/config/server-options.html#server-proxy).

### Race-condition design review and selected approach

Initial proposal: PostgreSQL unique normalized email; per-account row locks shared by
verification and resend; challenge reservation committed before SMTP; delivery
finalization conditional on challenge ID. Registration uniqueness works even when
there is no existing User row to lock. Verification changes and failed-attempt
accounting must commit atomically and correct concurrent consumption may succeed
only once. No transaction remains open through SMTP network I/O.

The user first selected "Explain and show related documents"; that was not approval.
Explanation covered duplicate inserts, simultaneous resends and stale delivery
completion. The tradeoff is same-account lock waiting; version checks/retries remain
an alternative. Other accounts need not be serialized together.

After the explanation, the user selected "Prefer version checks and retries".
Use an explicit verification-state version and conditional writes (email-keyed before User creation under the later email-first revision);
if a concurrent writer changed the version, roll back the attempt and retry with
fresh state in a new transaction. Apply this across resend reservation, attempt
accounting and challenge consumption. Database uniqueness still arbitrates email
inserts, as already approved in the field rules. This replaces explicit application
SELECT FOR UPDATE coordination; normal internal PostgreSQL write locking remains.
Do not hold transactions across SMTP; finalize only the matching challenge. A
failed/retried reservation attempt must not dispatch email. Retry bounds and
user-visible conflict behavior were presented for the next approval.
The user subsequently approved three total optimistic attempts with retryable 409
on exhaustion. A failed reservation has no database mutation or email dispatch.
SMTP follows a successful committed reservation; delivery finalization is an atomic
challenge-ID/status-conditional write. Obsolete completion cannot modify a replacement.

References: [unique constraints](https://www.postgresql.org/docs/18/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS),
[row locks](https://www.postgresql.org/docs/18/explicit-locking.html#LOCKING-ROWS),
[transactions](https://www.postgresql.org/docs/18/tutorial-transactions.html).

## Related requirements

Read [repository rules](../../AGENTS.md),
[constitution](../../.specify/memory/constitution.md),
[current scope](../_shared/business/scope-update.md),
[US001](us-001-register-account/spec.md) and
[US002](us-002-manage-session/spec.md). The scope amendment and story scenarios
still need fresh updates for the newly reconfirmed authentication extensions.

## Final approval and new-main reconciliation

Actual user response: "Approve design and proceed through implementation".
The user then requested pulling new main and avoiding repeated approval of designs
already chosen there. Fetched main and fast-forwarded local main and the feature
branch to d2aa072c61892261c700e7b89c17c19babb78594; the design record was preserved.

Adopt main's npm workspaces, apps/api NestJS module, apps/web React/Vite application,
locked versions, existing PostgreSQL 16 Compose service and Trip CRUD migration.
Do not create competing root server/web applications. Add account functionality
inside these apps, preserve existing migration 001 bytes and add 002. Preserve
Trip endpoints at /api/trips; account endpoints use /api/v1. Cookie Path=/api covers
both. The shared session guard will accept the real cookie and compatible Bearer
sessions, with verified-principal checks. Remove the browser's fixed development
token fallback and default public token seeding; Trip ownership and membership
checks remain authoritative. Trip locking design is outside the account-only
optimistic concurrency change and remains as chosen by new main.

New databases remain separate from existing local data. Preserve legacy users,
Trip ownership and migration history in upgrade tests; accounts without a real
credential/verification remain non-login-capable rather than being falsely verified.
Revoke old development sessions when authentication enforcement is introduced.
No production database upgrade, deployment, remote push or native Spec Kit install
is authorized or claimed. New main's optional review evidence rules are preserved.


## Approved material revision: email-first signup

24 November 2026: independent review identified that mailbox verification could
activate a pending password selected by another person. The user proposed verifying
email before choosing username/password, then explicitly selected "Approve email-first
signup". This supersedes the earlier account-first pending-User lifecycle and the
unapproved password-at-verification proposal.

1. Enter email and request verification; store only challenge/rate state, no User/password.
2. Verify the code and issue a ten-minute single-use HttpOnly signup proof to that browser.
3. Submit the already-defined display name (3-30 characters) and chosen password;
   atomically consume the email-bound proof and create a verified Traveler. No session
   is created until explicit login. Database uniqueness arbitrates concurrent completion.

Keep approved code expiry/attempt/cooldown/rolling limits and password rules. Verified
accounts cannot change credentials through this flow. Existing legacy/pending records
are preserved, not silently activated or reassigned. Google verified identity creation
remains separate and follows the approved stable-subject/collision policy. Additive
migration003 introduces pre-account signup state/grants; do not rewrite applied001/002.
The user approved this full flow and authorized continuing implementation; routine
technical choices require no repeated tooling approval.

## User-directed revision: reject existing emails before code entry

24 November2026: the user reported that an already created account's email could
still advance to Check your inbox and explicitly required blocking that step. The
prior generic success acknowledgment for existing identities is superseded. Signup
start, resend and verification reject an existing normalized password/Google/legacy
User with409 EMAIL_EXISTS and a field error, before challenge/proof mutation or email
dispatch. The client stays on, or returns to, email entry, clears obsolete code/password
and offers Sign In while retaining the entered email. Existing account credentials,
verification and sessions remain unchanged. Final registration uniqueness continues
to arbitrate concurrent completion. Login's generic credential errors are unchanged.

## Approved pre-send domain check, 24 November 2026

The user approved DNS domain validation before real verification delivery. In Gmail
mode, signup start and resend reject nonexistent domains, explicit null MX and no
usable MX/A/AAAA route with400 EMAIL_DOMAIN_INVALID and email guidance. Temporary
DNS errors or a five-second check deadline return503 EMAIL_DOMAIN_UNAVAILABLE and
ask the user to retry. No challenge or dispatch is reserved on either failure.
Existing-account rejection precedes DNS; uniqueness is rechecked in the reservation
transaction. DNS runs outside transactions. Existing codes survive a failed check.
Preview mode remains offline and sends no real email. Node's built-in resolver uses
two-second query timeouts, one try, and cancellation at the overall deadline.

A usable domain is not proof that an individual mailbox exists or accepts mail.
Only receiving and entering the code proves inbox access. No third-party mailbox
lookup service, recipient probing or new credentials are introduced. Routing follows
[RFC7505](https://www.rfc-editor.org/rfc/rfc7505.html), including A/AAAA fallback
when MX is absent. The UI keeps initial failures on email entry and returns there
if a resend finds an invalid domain; temporary resend failures preserve code entry.


## ORM migration and CI integration, 24 November 2026

User requested adopting main’s Drizzle stack and combining CI flows on the login
branch. New account migrations use the native Drizzle migrator with generated
schema snapshots. Existing custom history is checksum-verified and adopted without
replaying already-applied account changes. Legacy ledger rows remain audit history;
unknown or conflicting history requires owner review. Existing migration SQL and
account policies are preserved. Main’s Drizzle Trip queries use ormTransaction;
account services retain their established raw-client transaction interface. The
unified main CI workflow includes all account acceptance stages and web-unit coverage
of the actual account App. This changes migration tooling, not account requirements.
