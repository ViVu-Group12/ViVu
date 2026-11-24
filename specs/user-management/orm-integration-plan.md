# Account ORM migrations and unified CI integration

Goal: merge main d74121b into the existing account branch, adopt Drizzle migration history safely, and combine account acceptance checks with main CI. Preserve all approved account/session/verification behavior and private.env.

- Preserve account server authorization and Figma UI when resolving main conflicts; use main Drizzle Trip queries with a separate ORM transaction method so raw account transactions remain compatible.
- Define all account tables/checks/indexes in the Drizzle schema. Add account and email-first SQL as forward Drizzle migrations without changing historical SQL or replaying applied account upgrades.
- Replace custom migration execution with Drizzle's native migrator. Before adoption, verify legacy filename/checksum history, import only genuinely applied versions, validate an unjournaled legacy core schema, and reject ambiguous/partial account history. Preserve the legacy ledger as audit history.
- Use native migration journal checksums and canonical newline acceptance. Do not re-run existing account migrations: this would revoke sessions and duplicate schema changes.
- Run database tests in disposable databases so original public-schema Drizzle SQL stays immutable and journals are isolated. Verify fresh, legacy and already-upgraded account transitions, repeated migration, checksum failure, rollback, and preserved accounts/sessions/Trip ownership.
- Fold accounts.yml into ci.yml: main formatting/lint/typecheck/web tests plus account API/Trip/browser tests, isolated DB preparation, migrate twice, safe seed, documentation regression and build fingerprint. Preview/fake providers only; no live emails or OAuth secrets.
- Retain existing private-path denial and same-origin Vite proxy. Export the actual account App for main's Vitest coverage; unauthenticated App tests must show login.
- Run lint, formatting, workspace builds/typechecks, API/web/browser and documentation checks. One fresh final review. Finish locally on the login branch; no new push request has been made for this integration.

Native Drizzle migration metadata may exist empty after failed migration; no failed application DDL or applied journal entry may persist. History adoption records only already-applied SQL and never changes account data. Test-only parent databases require CREATEDB; existing application databases are never reset.


Execution complete locally on24November2026. Source fingerprint: `50fa3d4d4595955dd21877a5bf60d49dc040e656be7f20d14cd3dff70a046b80`.
Native-history adoption observed RED/GREEN. Final results:94 API tests plus1 web
unit test,16 browser cases, both builds/typechecks, zero-warning lint, formatting,
documentation and validator regression all Pass. Drizzle generation reports no
schema changes. A fresh review found no important correctness or data safety issues;
non-blocking extra journal rollback assertion is deferred. Evidence is recorded in
[acceptance evidence](acceptance-evidence.md). Remote CI/deployment not executed.
