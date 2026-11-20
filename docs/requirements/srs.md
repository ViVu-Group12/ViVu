# ViVu Current Software Requirements Specification

Authority: [scope amendment](../business/scope-update.md). This revision separates
active requirements from the [archived SRS](../archive/shared-review-baseline/docs/requirements/srs.md).

## Active User Stories

| Story | Goal | Priority |
|---|---|---|
| [US001](../../specs/user-management/us-001-register-account/spec.md) | Register an account | P1 |
| [US002](../../specs/user-management/us-002-manage-session/spec.md) | Sign in and manage my session | P1 |
| [US003](../../specs/trip-itinerary-management/us-003-create-trip/spec.md) | Create and view a private Trip | P1 |
| [US004](../../specs/trip-itinerary-management/us-004-update-delete-trip/spec.md) | Update or delete my Trip safely | P1 |
| [US005](../../specs/trip-itinerary-management/us-005-manage-activities/spec.md) | Manage daily activities | P1 |
| [US006](../../specs/trip-itinerary-management/us-006-confirm-overlaps/spec.md) | Understand and confirm overlapping activities | P1 |
| [US007](../../specs/trip-itinerary-management/us-007-suggest-selected-activity-order/spec.md) | Review an order for places I selected | P2 |
| [US009](../../specs/service-discovery/us-009-discover-services/spec.md) | Discover source-backed travel records | P1 |
| [US013](../../specs/collaborative-planning/us-013-invite-trip-members/spec.md) | Invite Travelers to my Trip | P1 |
| [US014](../../specs/collaborative-planning/us-014-manage-member-permissions/spec.md) | Enforce member permissions | P1 |
| [US015](../../specs/budget-expense-management/us-015-record-shared-expenses/spec.md) | Record budget and shared expenses | P1 |
| [US016](../../specs/budget-expense-management/us-016-view-shares-balances/spec.md) | See accurate shares and balances | P1 |
| [US017](../../specs/review-rating/us-017-submit-review-with-evidence/spec.md) | Submit a review with evidence | P1 |
| [US018](../../specs/review-rating/us-018-view-place-ratings/spec.md) | View place reviews and ratings | P1 |
| [US019](../../specs/discovery-and-external-contact/us-019-natural-language-discovery/spec.md) | Search using natural language | P1 |
| [US020](../../specs/discovery-and-external-contact/us-020-contact-establishment/spec.md) | Contact a hotel or restaurant externally | P1 |
| [US021](../../specs/review-summarization/us-021-summarize-highlight-reviews/spec.md) | Summarize reviews and highlight important positive and negative details | P1 |

The linked story files own exact Given/When/Then scenarios. Each has one story,
plan, tasks and checklist. [Requirements disposition](outline.md) preserves global
FR IDs; [inventory](../../specs/inventory.json) owns active/withdrawn/blocked status.

## Scope and Behavior

Manual itinerary decisions and explicit ordering confirmation remain mandatory.
Natural-language discovery and review summaries are separate read-only assistance
flows; neither writes planning data. External contacts never create reservations.
Known hard exclusions, unknown evidence, source attribution and symmetric important
review details follow BR33–BR38. FR23–FR24 require receipt/invoice or photo evidence and eligible public review reads; see BR25–BR26 and BR39–BR40.

## Acceptance and Open Decisions

Accept only actual verified active-story scenarios. Retired booking-gated review tests are not release gates; active US017–US018 scenarios are. Data-source ownership,
vendors, retention, moderation, ranking weights and revised estimates remain open.
No implemented API, passing application test or deployed release is claimed.
