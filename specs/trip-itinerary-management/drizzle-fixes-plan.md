# Drizzle regression fixes implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the three reproduced PR18 regressions without changing account-feature work.
**Architecture:** Normalize accepted ISO date inputs before Trip persistence and range validation. Adopt existing databases only after validating the legacy schema, with atomic, retryable baseline journal creation.
**Tech Stack:** Existing TypeScript, NestJS, Drizzle, node-postgres and PostgreSQL.
**Spec:** [US003](us-003-create-trip/spec.md) and [US004](us-004-update-delete-trip/spec.md).

## Global constraints

- Preserve existing databases and ignored local.env; use disposable test databases only.
- Public Trip access and existing role/version rules remain unchanged.
- Target current main after upstream PR18 was merged; never merge or replace account work.

## Review focus

- Full ISO timestamps accepted by DTO validation must create every inclusive TripDay.
- Partial updates must normalize supplied dates and preserve omitted dates.
- Existing empty Drizzle journals must recover without duplicate-table failures.
- Incomplete legacy schemas must fail clearly without recording a successful baseline.
- Baseline metadata changes must roll back on validation or insertion failure.

## Tasks

- [x] Add timestamp creation/update regressions and observe RED; normalize accepted dates and verify GREEN.
- [x] Add isolated PostgreSQL migration regressions for fresh/legacy/empty-journal/incomplete schemas; observe RED.
- [x] Validate legacy schema and transact baseline adoption with migration serialization; verify GREEN and repeatability.
- [x] Run API/typecheck/build/docs checks, obtain a fresh branch review, and record outcomes.
Publication follows the user-authorized issue/branch/PR workflow; the PR describes trigger, impact, fix and validation for each bug.

## Execution evidence

Issue: [#21](https://github.com/VuxLaan156/ViVu/issues/21). Based on PR18 head
`c45e1643a3f7c3b2d5cdf4aedf556614a6d5c3d9` on24November2026.

Observed RED before implementation: both timestamp service regressions failed;
legacy empty-journal, incomplete-schema and concurrent-adoption cases failed.
Before rebasing onto merged main, workspace typechecks and both builds exited0; all21 API tests passed
(11 service and10 real PostgreSQL cases); documentation validation passed. Tests
covered fresh/repeated migration, preserved legacy rows, empty journal recovery,
missing tables/columns/foreign keys/owner index, failed insertion rollback,
concurrent adoption, and actual timestamp Trip creation/extension.

A fresh independent review found no additional important correctness or data safety
issues. The literal npm verify command could not invoke the Windows python3 alias;
its component checks were run with the installed python launcher instead. No
production databases were used, and local.env was preserved. The unrelated editor
settings change is excluded from these fixes.

Ruling: work in a new branch of the existing clean checkout, rather than create
another worktree; the user requested a branch and the existing account work was
already committed and pushed. Restore accepted timestamp compatibility by keeping
the supplied calendar date, matching PostgreSQL date casts rather than shifting it
to a different date through UTC conversion. PR18 was merged during execution, so the fix branch was fast-forwarded to main d74121b and the new PR targets main. The same fixes were restored without conflicts; current main lint, formatting and web tests are included in final validation.

Current main adds formatting, linting and a web unit test. Its locked dependencies
omit Rollup's Windows native package. Local verification restores the matching
4.68.8 binary after npm ci without changing manifests or the lockfile. The checked-in
CI remains Linux-based and does not depend on this local Windows workaround.

Final validation on main d74121b: both builds passed;21 API tests passed, including
10 real PostgreSQL cases, and the web unit test passed. Workspace typechecks,
ESLint and documentation checks passed. Prettier passed for tracked code and the
new files with Windows checkout line endings accepted; changed code uses LF.
The CI workflow now creates its test parent and exports TEST_DATABASE_URL so the
database regressions run on its PostgreSQL service. Remote CI has not yet run for
this fix branch. Private.env and the unrelated local editor preference are excluded.
