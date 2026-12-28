# US024 Submit listings and view decisions

Feature: [Provider Management](../README.md)
Story ID: US024
Status: Active scope; local API and UI verification updated for service listings on `feat/59-provider-service-listings` (integrated with merged US022/PR #73 and US027/PR #68; Admin approval queue/audit UI pending PR #75 for US025–US026). See [evidence](../acceptance-evidence.md).
Delivery: Local implementation verified on `feat/59-provider-service-listings`

## User Story and Acceptance Scenarios

### US024 — Submit listings and view decisions (Priority: P1)

As a Provider, I want to submit my completed listings and view approval outcomes, so that I can correct rejected content and publish approved services.

**Independent verification:** Use two independent Provider owners, an applicant, an Admin and anonymous requests. Exercise every scenario directly through the API and verify persisted state, public eligibility, versions and audit records.

**Requirement mapping:** FR33; BR41-BR46 and existing BR02-BR04/BR35/BR40.
**Interface:** [Draft API contract](../contracts/openapi.json), operations tagged US024.

- **US024-AC01:** Given a valid owned draft, when submitted, then mark it Pending and expose it to Admin review without public publication.
- **US024-AC02:** Given an Admin decision, when the Provider views status, then show Pending/Approved/Rejected and any rejection reason for owned resources only.
- **US024-AC03:** Given rejected content, when corrected and resubmitted, then create a new pending version without self-approval.
- **US024-AC04:** Given an incomplete draft or stale version, when the owner submits it, then reject it without changing state. A restaurant needs an address and at least one priced menu item. A hotel needs an address and an indicative nightly price. Repeating a submission for the same pending version creates no duplicate queue item.
- **US024-AC05:** Given another Provider or an unsigned-in caller, when private status or rejection reasons are requested, then return 404 for the foreign resource or 401 without a session.
- **US024-AC06:** Given a rejected profile or service, when the owner resubmits a corrected draft, then require the current version and keep prior decisions in audit history without making the draft public.

## Data and Interfaces

Read the [data model](../data-model.md), [contract](../contracts/openapi.json) and [scope authority](../../_shared/business/scope-update.md). Identity and ownership come from the live session. Require current expectedVersion for state changes, lock the target before validating its transition, and commit decisions, role grants, eligibility versions and audit together. Private reads/writes to another Provider's resources return 404; missing session returns 401 and non-Admin administration returns 403. Browser mutations retain the existing CSRF checks.

## Dependencies

US022, US023; Admin decisions in US025/US026. Cross-feature integration follows the [Sprint 3 backlog](../../../docs/planning/sprint-3-backlog.md). Provider approval is not evidence of a visit, verified purchase, allergy safety or current availability. Admin/Provider status grants no private Trip, expense or receipt access. Booking, Slot, checkout and payment stay excluded.

## Success Criteria

Record actual outcomes for every US024-AC scenario on an identified build. The user approved the scope on 5 December 2026; schema details, implementation estimates and outstanding policy choices remain draft. A documentation validation result is not application acceptance evidence.
