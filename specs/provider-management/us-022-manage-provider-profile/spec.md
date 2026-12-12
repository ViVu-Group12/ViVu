# US022 Manage a Provider profile

Feature: [Provider Management](../README.md)
Story ID: US022
Status: Draft, active user-confirmed scope; implementation and acceptance tests Not Run.
Delivery: Sprint 3, Weeks 14-15, WBS 3.6; story points TBD pending team capacity review.

## User Story and Acceptance Scenarios

### US022 — Manage a Provider profile (Priority: P1)

As a Provider applicant, I want to create and edit my business profile, so that I can present accurate information for Admin approval.

**Independent verification:** Use two independent Provider owners, an applicant, an Admin and anonymous requests. Exercise every scenario directly through the API and verify persisted state, public eligibility, versions and audit records.

**Requirement mapping:** FR31; BR41-BR46 and existing BR02-BR04/BR35/BR40.
**Interface:** [Draft API contract](../contracts/openapi.json), operations tagged US022.

- **US022-AC01:** Given a signed-in user without a profile, when valid business/contact fields including the business address are saved as a draft with or without photos, then create one owned profile in Draft status without granting a Provider or Admin role.
- **US022-AC02:** Given the profile owner, when editing, then validate and save only that profile; another Provider cannot read or edit private profile data.
- **US022-AC03:** Given an unpublished/rejected profile, when discovery is read, then it is not public. The applicant cannot grant approval or Admin permissions.
- **US022-AC04:** Given a profile owner and its current version, when the owner edits an approved profile, then increment its version, return it to Draft and withhold its listings until the profile is approved again.
- **US022-AC05:** Given a forged ownerId, role, approval status or stale expectedVersion, when the applicant submits a mutation, then reject the request without changing another account, profile or publication state.
- **US022-AC06:** Given a user with an existing profile, when profile creation is retried or raced, then enforce one profile per owner without duplicate applications.

## Data and Interfaces

Read the [data model](../data-model.md), [contract](../contracts/openapi.json) and [scope authority](../../_shared/business/scope-update.md). Identity and ownership come from the live session. Require current expectedVersion for state changes, lock the target before validating its transition, and commit decisions, role grants, eligibility versions and audit together. Private reads/writes to another Provider's resources return 404; missing session returns 401 and non-Admin administration returns 403. Browser mutations retain the existing CSRF checks.

The profile shows the business address and optional photos. Its service section shows the address, menu and prices for each applicable owned listing. The public view includes only eligible listings.

## Dependencies

Sprint 1 authentication; 3.1 role/data design. Cross-feature integration follows the [Sprint 3 backlog](../../../docs/planning/sprint-3-backlog.md). Provider approval is not evidence of a visit, verified purchase, allergy safety or current availability. Admin/Provider status grants no private Trip, expense or receipt access. Booking, Slot, checkout and payment stay excluded.

## Success Criteria

Record actual outcomes for every US022-AC scenario on an identified build. The user approved the scope on 5 December 2026; schema details, implementation estimates and outstanding policy choices remain draft. A documentation validation result is not application acceptance evidence.
