# US026 Approve and moderate service listings

Feature: [Admin Moderation](../README.md)
Story ID: US026
Status: Active scope; local API and UI verification updated on `feat/60-admin-provider-approval` (combining Admin approval decisions with merged `ModerationModule` hide/restore in `#admin`). See [evidence](../acceptance-evidence.md).
Delivery: Sprint 3, Weeks 14-15, WBS 3.8, 3.9; local implementation verified on `feat/60-admin-provider-approval`.

## User Story and Acceptance Scenarios

### US026 — Approve and moderate service listings (Priority: P1)

As a Admin, I want to approve or reject submitted listings and hide or restore published content, so that I can keep discovery accurate and appropriate.

**Independent verification:** Use two independent Provider owners, an applicant, an Admin and anonymous requests. Exercise every scenario directly through the API and verify persisted state, public eligibility, versions and audit records.

**Requirement mapping:** FR35; BR41-BR46 and existing BR02-BR04/BR35/BR40.
**Interface:** [Draft API contract](../contracts/openapi.json), operations tagged US026.

- **US026-AC01:** Given a visible pending listing under an approved Provider, when Admin approves its current version, then make it eligible for discovery; rejection records a reason and never grants publication.
- **US026-AC02:** Given a published listing, when Admin hides it with a reason, then remove it from public results/details and audit actor/time/target.
- **US026-AC03:** Given previously approved hidden content, when Admin restores it, then publish only if the Provider is approved and the version is still eligible. Unauthorized/stale decisions fail.
- **US026-AC04:** Given a profile or listing loses approval, becomes hidden or is archived, when manual search, natural-language retrieval or direct detail access is requested, then exclude the listing before filtering/counting/pagination and return 404 for its public detail.
- **US026-AC05:** Given a hidden listing is corrected and resubmitted under an approved Provider, when Admin approves the new pending version, then preserve Hidden visibility and withhold discovery until a separate current-version restore decision satisfies all publication requirements.
- **US026-AC06:** Given two Admins act on the same target version or an audit write fails, when a decision is committed, then apply one versioned transition or roll back all changes, with no unaudited public exposure.

## Data and Interfaces

Read the [data model](../data-model.md), [contract](../contracts/openapi.json) and [scope authority](../../_shared/business/scope-update.md). Identity and ownership come from the live session. Require current expectedVersion for state changes, lock the target before validating its transition, and commit decisions, role grants, eligibility versions and audit together. Private reads/writes to another Provider's resources return 404; missing session returns 401 and non-Admin administration returns 403. Browser mutations retain the existing CSRF checks.

## Dependencies

US023, US024, US025; Sprint 2 catalog. Cross-feature integration follows the [Sprint 3 backlog](../../../docs/planning/sprint-3-backlog.md). Provider approval is not evidence of a visit, verified purchase, allergy safety or current availability. Admin/Provider status grants no private Trip, expense or receipt access. Booking, Slot, checkout and payment stay excluded.

## Success Criteria

Record actual outcomes for every US026-AC scenario on an identified build. The user approved the scope on 5 December 2026; schema details, implementation estimates and outstanding policy choices remain draft. A documentation validation result is not application acceptance evidence.
