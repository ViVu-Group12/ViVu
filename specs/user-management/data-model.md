# User Management account data model

Authority: [approved rebuild design](rebuild-design.md), US001 and US002. Extend new
main's users/sessions through the generated Drizzle 0001_accounts.sql migration; preserve the main Drizzle baseline and legacy Trip migration 001.

| Record | Invariant |
|---|---|
| User | UUID; unique trimmed/lowercase email <=254; displayName trimmed 3-30 code points; server-assigned TRAVELER on public creation; password/google/legacy credential kind; nullable verified timestamp |
| Session | SHA-256 of 256 random bits; user FK; creation/expiry/revocation; 24h browser session or 30d persistent, without extension |
| SignupState | Email-keyed versioned code challenge before User creation; keyed hash; ten-minute expiry; attempts 0-5; pending/sent/failed/consumed delivery |
| SignupProof | SHA-256 of purpose-separated random256-bit token; verified email FK; ten-minute expiry; single-use consumption atomic with verified User insertion |
| SignupDispatch | Each committed delivery reservation, including failures, counted in trailing hour; 60-second cooldown, five/hour |
| GoogleIdentity | Unique stable subject and unique User binding; deferred cross-table invariant prohibits password-account linking |
| GoogleAuthFlow | Hashed state and independent browser binding; encrypted PKCE verifier; nonce; ten-minute expiry; atomic single-use consumption |
| AuthRateLimit | Keyed route/client hash; database clock window; atomically shared count |

Password hashes encode scrypt N=131072/r=8/p=1, random salt16 and derived key64;
maxmem256MiB and two active operations per process. Public projections contain only
id, email, displayName and role. Raw credentials/codes/tokens never enter API JSON
or ordinary logs. Development preview files are private, ignored and unserved.

Pre-account email verification uses optimistic expected-version writes, with three complete
transaction attempts then retryable409. Failed attempts roll back; wrong-code budget
commits before public rejection. Reserve challenge and history together, send after
commit, finalize only matching pending challenge ID. SMTP is never in a transaction.
Google callback consumes valid bound flow before network exchange and creates User,
identity and session atomically; email collisions never link. Login session creation
and previous-token revocation are atomic; logout affects current session only.

Legacy users/Trip ownership remain intact during upgrade; old unproved sessions are
revoked and legacy identities are not silently assigned a credential or verified.
Normalized-email collisions stop the upgrade and roll back all changes. Migration
history includes checksums and replay safety. Tests operate on fresh isolated data.

Trip permissions remain separate. US025 adds a proposed server-granted PROVIDER role after profile approval while public signup still assigns TRAVELER. Provider retains ordinary authenticated Traveler features; grants never create Trip membership. Existing account implementation/evidence predates this extension and does not certify it. No Booking model is reintroduced.
See [API contract](contracts/openapi.json) and [plans](us-001-register-account/plan.md).

Only active email-first signup tables are included in the account migration. Unpublished
pre-email-first tables and migration hash overrides are omitted. Final registration
never issues a session.
Migration checksums canonicalize CRLF/LF and accept genuine legacy newline checksums
without changing applied_at; semantic SQL edits remain rejected.
