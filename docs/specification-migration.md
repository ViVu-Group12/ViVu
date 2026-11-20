> Scope precedence: [Current product scope](business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; evidence-required reviews replace the old booking gate.

# Specification Structure Migration

Historical folder/identifier migration record. Use [current inventory](../specs/inventory.json)
and [the review comparison](reviews/shared-chat-comparison.md) for present scope
and active/withdrawn/blocked status; the original migration counts below are not
the current release commitment.

The specifications now use `specs/<feature>/us-xxx-<story>/`. Business features
replace sprint-sized bundles. All 18 user-story texts and 73 acceptance scenarios
are preserved while their identifiers are normalized to US001–US018.

## Identifier Map

| Previous scoped ID | Current story |
|---|---|
| `001-accounts-trips/US01` | [US001](../specs/user-management/us-001-register-account/spec.md) |
| `001-accounts-trips/US02` | [US002](../specs/user-management/us-002-manage-session/spec.md) |
| `001-accounts-trips/US03` | [US003](../specs/trip-itinerary-management/us-003-create-trip/spec.md) |
| `001-accounts-trips/US04` | [US004](../specs/trip-itinerary-management/us-004-update-delete-trip/spec.md) |
| `001-accounts-trips/US05` | [US005](../specs/trip-itinerary-management/us-005-manage-activities/spec.md) |
| `001-accounts-trips/US06` | [US006](../specs/trip-itinerary-management/us-006-confirm-overlaps/spec.md) |
| `001-accounts-trips/US07` | [US007](../specs/trip-itinerary-management/us-007-suggest-selected-activity-order/spec.md) |
| `002-catalog-booking/US01` | [US008](../specs/service-catalog-management/us-008-publish-services-slots/spec.md) |
| `002-catalog-booking/US02` | [US009](../specs/service-discovery/us-009-discover-services/spec.md) |
| `002-catalog-booking/US03` | [US010](../specs/booking-management/us-010-reserve-places/spec.md) |
| `002-catalog-booking/US04` | [US011](../specs/booking-management/us-011-track-cancel-booking/spec.md) |
| `002-catalog-booking/US05` | [US012](../specs/booking-management/us-012-complete-booking/spec.md) |
| `003-collaboration-expenses/US01` | [US013](../specs/collaborative-planning/us-013-invite-trip-members/spec.md) |
| `003-collaboration-expenses/US02` | [US014](../specs/collaborative-planning/us-014-manage-member-permissions/spec.md) |
| `003-collaboration-expenses/US03` | [US015](../specs/budget-expense-management/us-015-record-shared-expenses/spec.md) |
| `003-collaboration-expenses/US04` | [US016](../specs/budget-expense-management/us-016-view-shares-balances/spec.md) |
| `004-verified-reviews/US01` | [US017](../specs/review-rating/us-017-submit-review-with-evidence/spec.md) |
| `004-verified-reviews/US02` | [US018](../specs/review-rating/us-018-view-place-ratings/spec.md) |

## Preservation and Boundaries

Story task descriptions/unchecked status and endpoint definitions are retained.
Common setup/integration obligations are expressed in feature dependencies and
story prerequisites/handover. Business rules, unresolved decisions, simulated
Booking behavior and the manual-first assistance correction remain in force.

Original combined files, including uncommitted scope changes, are preserved in a
local ignored migration backup before their old directories leave `specs/`.
This migration neither commits nor pushes changes and does not update the online
Google Doc's numbering. Global FR/AC, UC and T identifiers remain unchanged.
