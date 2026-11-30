# Account rebuild decisions and runtime inventory

User decisions and dates: [approved design](rebuild-design.md). New main d2aa072
established npm workspaces, NestJS/React/Vite, PostgreSQL16 Compose and Trip CRUD.
The user explicitly asked to reuse those choices without repeated tooling prompts.
This is account-local execution authority, not a fabricated team-wide Open Point approval.

Implement within apps/api and apps/web. Preserve 001_trip_crud.sql; generate the additive Drizzle 0001_accounts.sql from the active schema.
Use the repository spec/plan/tasks workflow, with no native Spec Kit installation.
The original account source was discarded as requested; only its Figma-supplied
background photo was reused as a design asset. No old account runtime was restored.

| Workspace | Runtime dependency | Resolved version |
|---|---|---|
| apps/api | @nestjs/common | 12.6.0 |
| apps/api | @nestjs/core | 12.6.0 |
| apps/api | @nestjs/platform-express | 12.6.0 |
| apps/api | class-transformer | 0.5.1 |
| apps/api | class-validator | 0.14.4 |
| apps/api | express | 5.3.0 |
| apps/api | google-auth-library | 11.3.4 |
| apps/api | nodemailer | 10.6.1 |
| apps/api | pg | 8.23.1 |
| apps/api | reflect-metadata | 0.2.2 |
| apps/api | rxjs | 7.8.2 |
| apps/web | @fontsource/playfair-display | 5.3.0 |
| apps/web | @fontsource/plus-jakarta-sans | 5.3.0 |
| apps/web | @vitejs/plugin-react | 4.7.0 |
| apps/web | react | 18.3.1 |
| apps/web | react-dom | 18.3.1 |
| apps/web | typescript | 5.9.3 |
| apps/web | vite | 6.4.6 |

The full lockfile pins transitive dependencies. Local environment: Node24.22.1,
npm10.8.3, Python3.13.3, PostgreSQL18.6. CI is configured for PostgreSQL16; its remote
execution is not claimed. The first restricted npm ci crashed; retry with registry
access and repository-local cache succeeded. Subsequent additions preserve main's
framework versions. Baseline Trip tests passed; baseline API build exposed a type-only
Principal import error, corrected without changing Trip behavior.

System-design differences from the earlier proposal are explicit: optimistic version
checks/retries instead of account row locks, 3-30-character names, uppercase/digit/symbol
password composition, and integration into the pulled apps/* layout. Existing Trip
locking is unchanged. Three optimistic conflicts return retryable409 without a failed
reservation dispatch. SMTP stays outside transactions; late completion matches its ID.

Remaining owner/environment work: live Gmail inbox observation, live Google consent,
production rollout/retention/monitoring and an authorized existing-database upgrade.
They are not silently counted as completed local acceptance.

Local configuration consolidation, user requested 24 November 2026: use one ignored
root .env for API, CLI scripts and browser acceptance configuration. Terminal-exported
variables retain priority. Merge preserves the former effective values (.env.rebuild
previously overrode .env), then removes the second file. No database is reset or renamed.
