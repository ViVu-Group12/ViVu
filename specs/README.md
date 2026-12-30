# ViVu Feature and User Story Specifications

Authority: [current scope amendment](_shared/business/scope-update.md).
The [inventory](inventory.json) distinguishes active work from traceability.

## Folder Structure

```text
specs/
  inventory.json
  _shared/                   # scope, rules, design and acceptance context
  <feature>/
    README.md
    data-model.md
    research.md
    contracts/openapi.json
    us-xxx-<story>/
      spec.md
      plan.md
      tasks.md
      checklists/requirements.md
```

Story IDs are globally unique and stable; feature-local numbering need not start
at 001. Exactly one user story belongs in each spec.md. The structure does not
imply that a Spec Kit CLI is installed.

## Active Stories

| ID | Story | Feature |
|---|---|---|
| [US001](user-management/us-001-register-account/spec.md) | Register an account | user-management |
| [US002](user-management/us-002-manage-session/spec.md) | Sign in and manage my session | user-management |
| [US003](trip-itinerary-management/us-003-create-trip/spec.md) | Create and view a private Trip | trip-itinerary-management |
| [US004](trip-itinerary-management/us-004-update-delete-trip/spec.md) | Update or delete my Trip safely | trip-itinerary-management |
| [US005](trip-itinerary-management/us-005-manage-activities/spec.md) | Manage daily activities | trip-itinerary-management |
| [US006](trip-itinerary-management/us-006-confirm-overlaps/spec.md) | Understand and confirm overlapping activities | trip-itinerary-management |
| [US007](trip-itinerary-management/us-007-suggest-selected-activity-order/spec.md) | Review an order for places I selected | trip-itinerary-management |
| [US028](trip-itinerary-management/us-028-view-itinerary-routes/spec.md) | View saved itinerary routes and distances | trip-itinerary-management |
| [US009](service-discovery/us-009-discover-services/spec.md) | Discover source-backed travel records | service-discovery |
| [US013](collaborative-planning/us-013-invite-trip-members/spec.md) | Invite Travelers to my Trip | collaborative-planning |
| [US014](collaborative-planning/us-014-manage-member-permissions/spec.md) | Enforce member permissions | collaborative-planning |
| [US015](budget-expense-management/us-015-record-shared-expenses/spec.md) | Record budget and shared expenses | budget-expense-management |
| [US016](budget-expense-management/us-016-view-shares-balances/spec.md) | See accurate shares and balances | budget-expense-management |
| [US017](review-rating/us-017-submit-review/spec.md) | Submit a review | review-rating |
| [US018](review-rating/us-018-view-place-ratings/spec.md) | View place reviews and ratings | review-rating |
| [US019](discovery-and-external-contact/us-019-natural-language-discovery/spec.md) | Search using natural language | discovery-and-external-contact |
| [US020](discovery-and-external-contact/us-020-contact-establishment/spec.md) | Contact a hotel or restaurant externally | discovery-and-external-contact |
| [US021](review-summarization/us-021-summarize-highlight-reviews/spec.md) | Summarize reviews and highlight important positive and negative details | review-summarization |
| [US022](provider-management/us-022-manage-provider-profile/spec.md) | Manage a Provider profile | provider-management |
| [US023](provider-management/us-023-manage-owned-service-listings/spec.md) | Manage owned service listings | provider-management |
| [US024](provider-management/us-024-submit-listings-view-decisions/spec.md) | Submit listings and view decisions | provider-management |
| [US025](admin-moderation/us-025-approve-provider-profiles/spec.md) | Approve or reject Provider profiles | admin-moderation |
| [US026](admin-moderation/us-026-approve-moderate-listings/spec.md) | Approve and moderate service listings | admin-moderation |
| [US027](admin-moderation/us-027-moderate-reviews/spec.md) | Moderate reviews and refresh public feedback | admin-moderation |

## Retired Story IDs

US008 and US010–US012 are withdrawn and reserved; do not reuse them. Compact tombstones remain in [inventory.json](inventory.json). The removed Provider/booking specifications are available in Git history at commit `c7406e8`; they are not implementation inputs.

The current tree contains ten active feature folders, 24 stories and 177 acceptance scenarios. `_shared/` holds required specification context and is not a feature or story folder.

Manual planning and selected-Activity ordering remain in scope; autonomous Trip
generation is excluded. Natural-language discovery and review summarization are
separate active LLM uses. External contact creates no reservation or tracking.
Provider profile/service management and Admin approval/moderation are added under US022-US027; details and estimates are recorded in the [Sprint 3 backlog](../docs/planning/sprint-3-backlog.md).
Review authoring is optional and requires no evidence or itinerary Activity; public ratings use eligible reviews.
Summarization consumes authorized review text without assuming verified service use or accessing private proof.

Read the [shared specification context](_shared/README.md),
[constitution](../.specify/memory/constitution.md) and
[business rules](_shared/business/business-rules.md). Application tests are Not Run.
Issue #1 tracks the traveler-story and acceptance-criteria update. Cloud document synchronization is separate.
