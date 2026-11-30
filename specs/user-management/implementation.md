# Account rebuild and Trip integration

Branch: feat/7-account-login-register-role-access. Integrated baseline: main6362978.
The account implementation is fresh under apps/api/src/accounts and apps/web/src/accounts.
Existing Trip CRUD remains under its original module and now receives real verified
cookie identity. Its fixed public demo-token fallback and seed have been removed.
User-approved choices are in [design](rebuild-design.md); actual checks belong in
[acceptance evidence](acceptance-evidence.md). No deployment or remote CI is claimed.

## Local startup with the existing Compose service

Use Node >=22.22.3 (this run uses24), Python3 and PostgreSQL. New main's Compose
service remains PostgreSQL16; never delete its volume to prepare account tests.
From the repository root:

```powershell
npm ci
npm run accounts:init
docker compose up -d postgres
docker compose exec postgres createdb -U vivu vivu_test
docker compose exec postgres createdb -U vivu vivu_browser
npm run db:migrate
npm run db:seed
npm run build
```

Compose creates the application database `vivu`. Create the test/browser databases only once; existing database names must be inspected rather
than dropped. accounts:init preserves an existing .env and never overwrites its settings. When
creating a new .env, it adds separate database URLs and a random AUTH_SECRET.
Edit its connection details for your local server without sharing credentials.
Configuration precedence: explicitly exported environment, then the single root
.env file. Clear stale shell DATABASE_URL exports before migration if they target old data.
The migration command uses DATABASE_URL without requiring a particular database name.
Its preflight validates existing schema and migration history before applying account changes.

Run `npm run dev:api` and `npm run dev:web` in separate shells, then open
[ViVu locally](http://127.0.0.1:5173). Use that exact hostname/origin. Enter email, verify its code, choose name/password, sign in, create a Trip, reload and sign out. Use Edit display name in the signed-in header to update your name through
PATCH /api/v1/me. Saving, validation errors and cancel are supported. No password reset exists.

Development MAIL_MODE=preview does not send email. After explicitly requesting signup verification for your
chosen development recipient, obtain its latest private code in your local terminal:

```powershell
npm run mail:preview -- your-development-recipient@example.com
```

Only this deliberate private-inbox command prints a development code; ordinary API
responses/logs do not. See [provider setup](gmail-setup.md) for real delivery/Google.

For the built UI on the API server, set APP_ORIGIN to its actual browser origin
(for example http://127.0.0.1:3000 in local development) before `npm start`.
Production requires a configured HTTPS origin, Secure cookies and real Gmail mode;
production rollout, proxy infrastructure and backup scheduling are outside this task.

## This machine's isolated test environment

A fresh native PostgreSQL18.6 cluster was provisioned under ignored
.local/account-rebuild/pgdata on 127.0.0.1:55433, using newly generated local credentials.
It owns only vivu_rebuild, vivu_rebuild_test and vivu_rebuild_browser. Original .env,
.local/pgdata, .local/pgtest and existing databases were not reset. PostgreSQL16 CI
is configured but not certified by the local PostgreSQL18 results.

If this task's native test cluster is stopped, start it from your own PowerShell:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D .local/account-rebuild/pgdata -l .local/account-rebuild/postgres.log -o '-h 127.0.0.1 -p 55433' start
```

That command is specific to the cluster created on this machine, not a portable
installation step. Do not apply it to your old clusters. The application loads the
single root .env. The user authorized merging the prior .env/.env.rebuild values
into that file, preserving all effective database and sender settings.

## Reproduce validation

```powershell
npm run build
npm test
npm run test:e2e
python tools/validate_docs.py
python tools/identify_build.py
git diff --check
```

Database-backed API suites skip when TEST_DATABASE_URL is unset. When configured,
the URL must point to a local database ending in `_test`; invalid configured URLs fail.
Browser tests require a local database ending in `_browser`; they never fall back to DATABASE_URL. API tests create and
remove only randomly named disposable databases; the test role needs CREATEDB. The configured test parent is never reset. Browser tests create synthetic
accounts and private preview files; production transports are disabled. Install
Chromium once with `npx playwright install chromium` if it is unavailable.

New migrations use Drizzle’s native migrator and journal, with checksums and advisory coordination;
001_trip_crud.sql and the main Drizzle baseline are unchanged. Generated Drizzle
0001_accounts.sql preserves existing users/Trips, normalizes emails,
adds credential state and revokes sessions lacking verification proof. A normalized
email collision aborts and rolls back the entire migration. Legacy users are preserved
without falsely granting credentials/verification or reassigning Trip ownership.
The same migration introduces pre-account email challenges and single-use signup proofs; final
registration atomically creates a verified User only after email ownership proof.
Review a production/legacy upgrade separately; no such database was upgraded here.

## Recovery boundaries

Before a later authorized existing-database upgrade, take an owner-controlled backup
and restore it into a separate database for validation. Never reset a shared database
as an upgrade strategy. Reverting application source alone is not a safe database
rollback. No backup/restore execution or production readiness is claimed by this task.


## Drizzle and CI integration

The active migrations are in apps/api/drizzle. The original 001_trip_crud.sql under
apps/api/migrations remains an immutable audit input for legacy checksum verification.
Its legacy ledger can be adopted into the standard Drizzle journal before the
account migration runs. Unpublished account SQL copies and hash transitions are removed. Native
Drizzle history is also validated before execution; newline-only equivalents are
accepted and SQL edits are rejected. See the [integration plan](orm-integration-plan.md).
Native Drizzle may leave empty metadata after a failed execution; failed application
DDL and failed applied-history entries roll back. No existing real account database
was upgraded as part of local validation.

The single ci.yml combines main’s format/lint/typecheck/web checks with account
API/Trip/browser acceptance and safe migration replay. Separate accounts.yml is
removed. CI uses only disposable PostgreSQL databases and offline email previews.


Account tables follow the same Drizzle pgTable and drizzle-kit generate workflow as
CRUD. The active table/column/constraint/index/FK migration DDL is generated from
apps/api/src/db/schema.ts. Custom SQL is limited to data preflight/normalization,
legacy-session revocation and PostgreSQL identity triggers. Only main baseline history is supported; unpublished account migration hashes
are rejected as changed or unknown history. Existing branch-only account databases
need separate owner-controlled reconciliation before using the consolidated migration.
