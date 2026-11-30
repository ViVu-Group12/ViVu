# Account ORM migrations and unified CI integration

Goal: merge current main6362978 into the existing account branch, adopt Drizzle migration history safely, and combine account acceptance checks with main CI. Preserve all approved account/session/verification behavior and private.env.

- Preserve account server authorization and Figma UI when resolving main conflicts; use main Drizzle Trip queries with a separate ORM transaction method so raw account transactions remain compatible.
- Define all account tables/checks/indexes in the Drizzle schema. Generate account and email-first schema DDL with Drizzle Kit from pgTable definitions, with custom data/trigger steps without changing historical SQL or replaying applied account upgrades.
- Replace custom migration execution with Drizzle's native migrator. Before adoption, verify legacy filename/checksum history, import only genuinely applied versions, validate an unjournaled legacy core schema, and reject ambiguous/partial account history. Preserve the legacy ledger as audit history.
- Use native migration journal checksums and canonical newline acceptance. Do not re-run existing account migrations: this would revoke sessions and duplicate schema changes.
- Run database tests in disposable databases so original public-schema Drizzle SQL stays immutable and journals are isolated. Verify fresh, legacy and already-upgraded account transitions, repeated migration, checksum failure, rollback, and preserved accounts/sessions/Trip ownership.
- Fold accounts.yml into ci.yml: main formatting/lint/typecheck/web tests plus account API/Trip/browser tests, isolated DB preparation, migrate twice, safe seed, documentation regression and build fingerprint. Preview/fake providers only; no live emails or OAuth secrets.
- Retain existing private-path denial and same-origin Vite proxy. Export the actual account App for main's Vitest coverage; unauthenticated App tests must show login.
- Run lint, formatting, workspace builds/typechecks, API/web/browser and documentation checks. One fresh final review. Finish locally on the login branch; no new push request has been made for this integration.

Native Drizzle migration metadata may exist empty after failed migration; no failed application DDL or applied journal entry may persist. History adoption records only already-applied SQL and never changes account data. Test-only parent databases require CREATEDB; existing application databases are never reset.


## Initial integration checkpoint

Execution complete locally on24November2026. Source fingerprint: `50fa3d4d4595955dd21877a5bf60d49dc040e656be7f20d14cd3dff70a046b80`.
Native-history adoption observed RED/GREEN. Final results:94 API tests plus1 web
unit test,16 browser cases, both builds/typechecks, zero-warning lint, formatting,
documentation and validator regression all Pass. Drizzle generation reports no
schema changes. A fresh review found no important correctness or data safety issues;
non-blocking extra journal rollback assertion is deferred. Evidence is recorded in
[acceptance evidence](acceptance-evidence.md). Remote CI/deployment not executed.


## User correction: schema-generated table creation

User clarified that table creation must use Drizzle definitions and generation,
like CRUD, rather than merely execute copied SQL through Drizzle. Pulled current
main6362978 (PR22 included), preserving its TripDay and migration regressions.
Regenerated 0001 account DDL and 0002 email-first DDL with drizzle-kit generate from
the real pgTable source, using a temporary staged schema export only to retain the
two existing upgrade boundaries. Original migration IDs/timestamps and snapshots
remain coherent; normal generation reports no schema changes. Only normalization,
old-session revocation and cross-table identity triggers require custom SQL.

An exact two-version hash transition supports the earlier unpublished copied-SQL
journal entries without replaying DDL or changing account/session data. Its positive
regression was RED before the compatibility mapping and GREEN afterward. Fresh
review verified both source/target hash pairs and found no important safety issues.
Main's migration test cases now verify all14 tables and3 versions; their random
fixture DBs explicitly opt in to the existing guarded CLI upgrade policy. Unified
CI is retained with those incoming cases. Existing real account DB/.env untouched.


Correction verification complete: source `b8c1cbd2185712e5db140b1a9e5f90937338806209878bb9985a15d85360f44a`. All107 API tests plus1 web test,
16 browser cases, both builds/typechecks, lint, formatting and documentation checks
Pass. Drizzle schema generation reports no remaining schema changes. Fresh review
found no important safety issues. Source and generated DDL now follow CRUD's schema
workflow; the compatibility mapping is limited to exact known unpublished hashes.


## PR19 review correction

The earlier integration checkpoints above describe superseded private-branch artifacts.
The merge-ready schema omits email_verifications, verification_dispatches and the unused
User verification version. One generated 0001_accounts.sql extends main's unchanged
0000 baseline with all active account/signup tables. Duplicate legacy account SQL and
private hash transitions are removed; only main's legacy Trip SQL can be adopted.
Semantic edits to applied migrations remain rejected. Local migration accepts the
configured DATABASE_URL; disposable tests require local `_test`/`_browser` databases,
and API integration suites skip when TEST_DATABASE_URL is unset.
