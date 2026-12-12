# Repository Working Rules & Agent Instructions

## Project Overview

ViVu is Group 12's travel planning and discovery platform.
This guide defines non-negotiable repository invariants, fast verification commands, and context navigation rules for autonomous coding agents.

## Clarification Before Work

If a requirement or instruction is unclear, ask the user for clarification before starting the affected work. Do not guess the user's intent.

---

## 1. Fast Feedback & Verification Commands

Agents must run verification checks before asserting that code or documentation is complete.

| Command | Purpose | When to Run |
|---|---|---|
| `npm run verify` | Full suite: docs validation, monorepo linting, typecheck, and unit tests | Before committing or completing any task |
| `python3 tools/validate_docs.py` | Validates spec structure, links, story IDs, and contracts | After editing any spec or markdown file |
| `npm run typecheck` | Strict TypeScript check across all workspaces (`api` & `web`) | After editing TypeScript code |
| `npm test` | Runs monorepo unit test suites (API Jest & Web Vitest) | After editing services, components, or utilities |
| `npm run db:migrate` | Applies incremental SQL migrations | After adding/updating DB schema in `apps/api/migrations/` |
| `npm run db:seed` | Seeds local PostgreSQL development data | When testing full local flows |

---

## 2. Context Navigation & Token Optimization

To preserve context window and avoid token bloat, **do not read the entire repository or all specifications upfront**.

When assigned a specific user story (e.g. `USxxx`):
1. **Read the Story Spec**: [spec.md](specs/) under `specs/<feature>/us-xxx-<story>/spec.md` (owns the exact Given/When/Then scenarios).
2. **Read the API Contract**: `specs/<feature>/contracts/openapi.json` (owns endpoints, request/response schemas).
3. **Read the Feature Data Model**: `specs/<feature>/data-model.md` (owns entity definitions and constraints).
4. **Inspect Existing Code**: Look at `apps/api/src/` or `apps/web/src/` for patterns before writing new code.
5. **Read Cross-Cutting Docs Only When Needed**:
   - Scope authority: [scope-update.md](specs/_shared/business/scope-update.md)
   - Business rules: [business-rules.md](specs/_shared/business/business-rules.md)
   - Architecture: [architecture.md](specs/_shared/design/architecture.md)

---

## 3. Core Architectural & Security Invariants

- **Server-Side Access Control**: Check principal (`@CurrentPrincipal()`), system role, Trip ownership, active membership, and parent-child resource relationships on every private action. UI element visibility does not protect data. Private reads return 404 to non-members.
- **Data Integrity & Transactions**: Use database transactions (`this.db.transaction(async client => ...)`) with consistent locking (`SELECT ... FOR UPDATE`) and conflict handling for versioned entities. Never allow unauthorized planning writes or inconsistent financial allocation.
- **User Agency & LLM Boundaries**: Travel decisions stay with the user. LLM assistance may suggest an order or route only within an explicit user selection; never invent destinations, add/remove activities, or modify itineraries without explicit user confirmation. Treat model output as untrusted structured input.
- **Scope Boundary**: Provider profile/service management and Admin approval/content moderation are active under US022-US027 (user-confirmed 5 December 2026). Public signup still assigns Traveler; Provider permissions require server-controlled onboarding and ownership checks. Internal Booking, Availability Slot, checkout and payment remain withdrawn. Do not implement booking-related logic or entities.

---

## 4. Branch Naming & Commits

- **Branch Naming**:
  - Format: `<type>/<short-description>` or `<type>/<issue-number>-<short-description>`.
  - Allowed types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.
  - Style: lowercase kebab-case.
  - **STRICT RESTRICTION**: Never use `codex/` or include `codex` anywhere in a branch name.
  - Do not invent issue numbers.
- **Single-Issue Scope & Branch Purpose Fidelity**:
  - One branch is for one task. Do not integrate other task branches into the current task branch.
  - Never work on multiple unrelated issues inside one branch.
  - Every branch must strictly adhere to its declared purpose and branch naming (e.g. do not bundle formatters, linter setups, CI/CD, or unrelated refactors into a feature or migration branch).
  - Unrelated work, peripheral tooling, or follow-up tasks must be executed on separate, dedicated branches with their own issue tracking and review cycle.
- **Commits & Merges**:
  - Conventional Commits: `<type>: <specific description>`.
  - Atomic purpose: never bundle unrelated changes.
  - Merge commits: use merge commits when merging completed topic branches to `main`.
  - Push only when explicitly requested.
- **Evidence-Based Claims**: Never claim approval, implementation, deployment, or passing tests without running checks and providing concrete output.

---

## 5. Specification Structure & Hygiene

- **Location**:
  - Cross-feature context: `specs/_shared/`
  - Feature stories: `specs/<feature>/us-xxx-<story>/`
- **Single-Story Structure**:
  - Each story folder must contain `spec.md`, `plan.md`, `tasks.md`, and `checklists/requirements.md`.
  - Each `spec.md` must contain exactly one independently testable user story with stable story IDs, priorities, an *As a / I want / so that* statement, and *Given / When / Then* acceptance scenarios.
- **Language**: English only; preserve Vietnamese personal names.
- **Validation**: Run `python3 tools/validate_docs.py` before committing any spec changes.
