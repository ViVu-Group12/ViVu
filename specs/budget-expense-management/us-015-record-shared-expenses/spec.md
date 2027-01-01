# US015 Record budget and shared expenses

Feature: [Budget and Expense Management](../README.md)
Story ID: US015
Status: Active scope. Revised expense permissions passed local API, UI and targeted browser checks.
Delivery: [#116](https://github.com/ViVu-Group12/ViVu/issues/116). See [local results](../acceptance-evidence.md).

## User Story and Acceptance Scenarios

### US015 — Record budget and shared expenses (Priority: P1)

As an active Trip member, I want to record expenses I paid and select who shares them, so that everyone can track their share of the trip.

**Independent verification:** Exercise every row of the table through the UI and direct API calls. Compare persisted expenses, shares and totals before and after denied or cancelled actions.

**Requirement mapping:** FR19, FR22.
**Interface:** GET/PATCH /trips/{tripId}/budget, GET /trips/{tripId}/participants, GET/POST /trips/{tripId}/expenses, PATCH/DELETE /trips/{tripId}/expenses/{expenseId}. See [US016](../us-016-view-shares-balances/spec.md) for balances.

| Action | Owner | Editor | Viewer |
| --- | --- | --- | --- |
| View expenses, shares and balances | Yes | Yes | Yes |
| Record a payment I made and choose participants | Yes | Yes | Yes |
| Edit or delete an expense I paid | Yes | Yes | Yes |
| Edit another member's expense | No | No | No |
| Delete another member's expense after confirmation | Yes | Yes | No |
| Set, change or clear the Trip budget | Yes | No | No |

Use the caller's current active membership in this Trip. System roles, including Admin, give no additional rights. An expense belongs to the stored payer, including older entries recorded by someone else. Sharing a cost does not make a participant its payer.

- **US015-AC01:** Given an active Owner, Editor or Viewer, when I record a positive integer-VND expense with eligible participants, then the UI shows me as the fixed payer and the server derives my membership ID and commits the expense and exact shares together.
- **US015-AC02:** Given a supplied payerMemberId, empty or duplicate participant list, cross-Trip participant or newly added inactive member, when I submit a create or edit, then the server rejects the invalid input with 400 and changes nothing.
- **US015-AC03:** Given spending above budget, when I record a valid expense, then it is saved and over-budget status is shown.
- **US015-AC04:** Given an active member, when I set, change or clear the budget, then only the Trip Owner may proceed with a current version and Editor or Viewer receives 403 with no mutation.
- **US015-AC05:** Given an existing expense, when I edit it, then only its active payer can change the amount, date, description or participants and the payer stays fixed. Other active members receive 403, including the Owner and Editors.
- **US015-AC06:** Given an existing expense, when I delete it, then any active payer can delete their own entry and only the Owner or an Editor can delete another payer's entry. A Viewer deleting someone else's expense receives 403.
- **US015-AC07:** Given an Owner or Editor deleting another payer's expense, when the UI requests confirmation, then cancelling sends no DELETE and confirming targets only the selected expense.
- **US015-AC08:** Given a private expense request, when the session is missing or invalid, then return 401. Hide resources with 404 from nonmembers and inactive members and for expenses outside the selected Trip. Recheck membership, role and payer in the write transaction and leave all data unchanged on denial.

## Business Context and Requirements

Requirements: FR19, FR22.
Read the feature [scope and shared rules](../README.md), [business rules](../../_shared/business/business-rules.md)
and [open decisions](../../_shared/business/open-points.md). Proposed policy defaults remain
unapproved unless their actual decision owner/date has been recorded.

## Data and Interfaces

Use the feature [data model](../data-model.md) and [API contract](../contracts/openapi.json).
The interface named above identifies this story's operation subset; the shared contract
also contains other stories from this feature.

## Dependencies

- [trip-itinerary-management](../../trip-itinerary-management/README.md)
- [collaborative-planning](../../collaborative-planning/README.md)

## Success Criteria

Every US015-AC scenario is verified on an identified build with actual outcomes
recorded in [acceptance evidence](../acceptance-evidence.md). NFR01–NFR06 and
relevant global test cases apply. Documentation checks are not application
acceptance evidence.
