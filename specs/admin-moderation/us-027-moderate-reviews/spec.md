# US027 Moderate reviews and refresh public feedback

Feature: [Admin Moderation](../README.md)
Story ID: US027
Status: Draft, active user-confirmed scope; implementation and acceptance tests Not Run.
Delivery: Sprint 3, Weeks 14-15, WBS 3.9; story points TBD pending team capacity review.

## User Story and Acceptance Scenarios

### US027 — Moderate reviews and refresh public feedback (Priority: P1)

As a Admin, I want to hide or restore reviews with recorded reasons, so that I can keep public feedback appropriate and traceable.

**Independent verification:** Use two independent Provider owners, an applicant, an Admin and anonymous requests. Exercise every scenario directly through the API and verify persisted state, public eligibility, versions and audit records.

**Requirement mapping:** FR36; BR41-BR46 and existing BR02-BR04/BR35/BR40.
**Interface:** [Draft API contract](../contracts/openapi.json), operations tagged US027.

- **US027-AC01:** Given a public review, when Admin hides it with a reason, then remove it from public reads, recalculate rating mean/count and invalidate affected summaries.
- **US027-AC02:** Given an eligible hidden review, when Admin restores it, then update public feedback consistently and record actor/time/target/reason.
- **US027-AC03:** Given a Provider or other non-Admin, when moderation or private-evidence access is attempted, then deny it; Admin moderation does not automatically grant private attachment access.
- **US027-AC04:** Given a public record with eligible reviews rated 4 and 5, when Admin hides the review rated 5, then show count 1 and mean 4, invalidate old summaries and exclude the hidden text and citations from any current output.
- **US027-AC05:** Given the last eligible review or an in-flight summary based on an older review-set version, when Admin hides that review, then show unrated/no-summary and reject the stale summary before it can be served as current.
- **US027-AC06:** Given a stale moderation version or failing audit/invalidation write, when Admin submits hide or restore, then return a conflict or failure and roll back the visibility, review-set version and audit transition together.

## Data and Interfaces

Read the [data model](../data-model.md), [contract](../contracts/openapi.json) and [scope authority](../../_shared/business/scope-update.md). Identity and ownership come from the live session. Require current expectedVersion for state changes, lock the target before validating its transition, and commit decisions, role grants, eligibility versions and audit together. Private reads/writes to another Provider's resources return 404; missing session returns 401 and non-Admin administration returns 403. Browser mutations retain the existing CSRF checks.

## Dependencies

US017, US018, US021; 3.1 moderation policy. Cross-feature integration follows the [Sprint 3 backlog](../../../docs/planning/sprint-3-backlog.md). Provider approval is not evidence of a visit, verified purchase, allergy safety or current availability. Admin/Provider status grants no private Trip, expense or receipt access. Booking, Slot, checkout and payment stay excluded.

## Success Criteria

Record actual outcomes for every US027-AC scenario on an identified build. The user approved the scope on 5 December 2026; schema details, implementation estimates and outstanding policy choices remain draft. A documentation validation result is not application acceptance evidence.
