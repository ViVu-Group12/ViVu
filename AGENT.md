# Repository Working Rules

## Project

ViVu is Group 12's travel planning and discovery platform. Read `README.md`,
`specs/_shared/business/scope-update.md` and the relevant feature specification before changing behavior.

## Branch names

- Use `<type>/<short-description>` when no issue number has been assigned.
- Use `<type>/<issue-number>-<short-description>` when working on an existing issue.
- Allowed types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.
- Use lowercase kebab-case. Do not use `codex/` or include `codex` in a branch name.
- Examples: `docs/vivu-documentation`, `docs/vivu-specifications`,
  `feat/12-trip-planner`, `fix/booking-capacity`.
- Do not invent issue numbers. Keep documentation and feature specifications on
  separate branches when requested.

## Commits and merges

- Use Conventional Commits: `<type>: <specific description>`.
- Split commits by a coherent purpose; do not mix unrelated changes.
- Inspect the staged diff and run checks appropriate to the change before committing.
- Use merge commits when merging completed topic branches to `main` so branch
  boundaries remain visible. Do not rewrite unrelated history.
- Follow the team's PR review policy for remote PRs. An explicit user request to
  merge locally authorizes the local merge without creating an invented approval.
- Push to a remote only when requested. Do not modify cloud document sharing as
  part of a repository update.

## Documentation and specifications

- Write project documentation and specifications in English; preserve personal names.
- Put required cross-feature specification context in `specs/_shared/` and feature stories in `specs/<feature>/`.
- Keep obsolete exports, delivery reports and withdrawn features outside the active tree; preserve stable retired IDs in the inventory and use Git history for historical material.
- Use `specs/<feature>/us-xxx-<story>/` with feature README/shared artifacts.
- Every story folder must contain `spec.md`, `plan.md` and `tasks.md`.
- Each story `spec.md` must contain exactly one independently testable user story with
  stable story IDs, priorities, an As a / I want / so that statement and Given /
  When / Then acceptance scenarios.
- Trace implementation tasks and validation scenarios to their user-story IDs.
- Keep source-backed requirements separate from proposed decisions. Do not claim
  approval, implementation, deployment or passing tests without evidence.
- Keep generated archives, PDF layout checks and contact sheets out of Git.
- Do not overwrite user changes or delete source material during reorganization.

<!-- postman-cli:installation:start -->
Postman CLI is installed on this device, and can be used for API Engineering work.
<!-- postman-cli:installation:end -->
