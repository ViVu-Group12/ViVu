# Repository Working Rules & Agent Instructions

## Project Overview

ViVu is Group 12's travel planning and discovery platform.
Before proposing or changing behavior, always read:
- [README.md](README.md)
- [specs/_shared/business/scope-update.md](specs/_shared/business/scope-update.md)
- The relevant feature specification under `specs/<feature>/`

---

## Core Agent Constraints

- **Branch naming**: Never use `codex/` or include `codex` in branch names.
- **Specification structure**: Use `specs/<feature>/us-xxx-<story>/`, with **exactly one** user story per `spec.md`.
- **User agency**: Travel decisions stay with the user. LLM assistance may suggest an order or route only within an explicit user selection; never invent destinations, add/remove activities, or modify itineraries without explicit user confirmation.
- **Evidence-based claims**: Do not claim approval, implementation, deployment, or passing tests without running checks and providing concrete evidence.

---

## Branch Naming Conventions

- Format:
  - `<type>/<short-description>` when no issue number has been assigned.
  - `<type>/<issue-number>-<short-description>` when working on an existing issue.
- Allowed types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.
- Style: lowercase kebab-case.
- Restrictions:
  - Do not use `codex/` or include `codex` anywhere in a branch name.
  - Do not invent issue numbers.
  - Keep documentation and feature specifications on separate branches when requested.
- Examples: `docs/vivu-documentation`, `docs/vivu-specifications`, `feat/12-trip-planner`, `fix/booking-capacity`.

---

## Commits and Merges

- **Conventional Commits**: Format commit messages as `<type>: <specific description>`.
- **Atomic Purpose**: Split commits by a coherent purpose; never bundle unrelated changes.
- **Verification Before Commit**: Inspect the staged diff and run appropriate validation/checks before committing.
- **Merge Commits**: Use merge commits when merging completed topic branches to `main` so branch history and boundaries remain visible. Do not rewrite unrelated history.
- **Pull Requests**: Follow the team's PR review policy for remote PRs. An explicit user request to merge locally authorizes the local merge without inventing an approval.
- **Pushing**: Push to a remote only when explicitly requested. Do not modify cloud document sharing as part of a repository update.

---

## Documentation and Specifications

- **Language**: Write all project documentation and specifications in English; preserve Vietnamese personal names.
- **Location**:
  - Put cross-feature specification context in `specs/_shared/`.
  - Put feature stories in `specs/<feature>/us-xxx-<story>/`.
- **Single-Story Structure**:
  - Each story folder must contain `spec.md`, `plan.md`, `tasks.md`, and `checklists/requirements.md`.
  - Each `spec.md` must contain exactly one independently testable user story with stable story IDs, priorities, an *As a / I want / so that* statement, and *Given / When / Then* acceptance scenarios.
- **Traceability**: Trace implementation tasks and validation scenarios to their user-story IDs.
- **Validation**: Run the documentation validator before committing spec changes:
  ```bash
  python3 tools/validate_docs.py
  ```
- **Hygiene**:
  - Keep obsolete exports, delivery reports, and withdrawn features outside the active tree; preserve stable retired IDs in the inventory.
  - Keep generated archives, PDF layout checks, and contact sheets out of Git.
  - Do not overwrite user changes or delete source material during reorganization.

---

## Architectural & Security Invariants

- **Server-Side Access Control**: Check principal, system role, Trip ownership, active membership, and parent-child resource relationships on every private action. UI element visibility does not protect data.
- **Data Integrity & Transactions**: Use database constraints and transactions with consistent locking and conflict handling. Never allow unauthorized planning writes or inconsistent financial allocation.
- **LLM Boundaries**: Treat model output as untrusted structured input. Validate selection equality, resource permissions, and day version before applying any confirmed ordering.
