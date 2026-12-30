# US025 Approve or reject Provider profiles

Feature: [Admin Moderation](../README.md)
Story ID: US025
Status: Active scope; local API and UI verification updated on `feat/60-admin-provider-approval` (integrated with `origin/main` US022/PR #73, US023–US024/PR #78, and US027/PR #68). See [evidence](../acceptance-evidence.md).
Delivery: Sprint 3, Weeks 14-15, WBS 3.8; local implementation verified on `feat/60-admin-provider-approval`.

## User Story and Acceptance Scenarios

### US025 — Approve or reject Provider profiles (Priority: P1)

As a Admin, I want to review Provider applications and record an approval decision, so that I can control which Providers can publish services.

**Independent verification:** Use two independent Provider owners, an applicant, an Admin and anonymous requests. Exercise every scenario directly through the API and verify persisted state, public eligibility, versions and audit records.

**Requirement mapping:** FR34; BR41-BR46 and existing BR02-BR04/BR35/BR40.
**Interface:** [Draft API contract](../contracts/openapi.json), operations tagged US025.

- **US025-AC01:** Given a pending Provider profile, when an Admin approves or rejects its current version, then persist the decision, actor and time atomically; rejection requires a reason.
- **US025-AC02:** Given a non-Admin or stale version, when deciding, then deny or return a conflict without changing state.
- **US025-AC03:** Given an approved profile alone, when discovery is read, then its unapproved services remain nonpublic.
- **US025-AC04:** Given concurrent Admin decisions for one pending profile version, when both requests are processed, then commit one transition and audit record, return 409 for the stale decision and leave no partial role grant.
- **US025-AC05:** Given an approved profile owned by a Traveler, when the approval transaction commits, then grant the Provider role server-side while retaining ordinary authenticated Traveler capabilities and without granting Admin or private Trip access.
- **US025-AC06:** Given a blank rejection reason or a nonpending profile, when a decision is submitted, then return a validation error or state conflict without changing the profile or its audit history.

## Data and Interfaces

Read the [data model](../data-model.md), [contract](../contracts/openapi.json) and [scope authority](../../_shared/business/scope-update.md). Identity and ownership come from the live session. Require current expectedVersion for state changes, lock the target before validating its transition, and commit decisions, role grants, eligibility versions and audit together. Private reads/writes to another Provider's resources return 404; missing session returns 401 and non-Admin administration returns 403. Browser mutations retain the existing CSRF checks.

## Dependencies

US022; 3.1 role matrix. Cross-feature integration follows the [Sprint 3 backlog](../../../docs/planning/sprint-3-backlog.md). Provider approval is not evidence of a visit, verified purchase, allergy safety or current availability. Admin/Provider status grants no private Trip, expense or receipt access. Booking, Slot, checkout and payment stay excluded.

## Success Criteria

Record actual outcomes for every US025-AC scenario on an identified build. The user approved the scope on 5 December 2026; schema details, implementation estimates and outstanding policy choices remain draft. A documentation validation result is not application acceptance evidence.
