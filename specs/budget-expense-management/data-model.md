# budget-expense-management Shared Data Model

Trip budget, Expense and ExpenseShare. Same-Trip payer/participants; integer VND; deterministic equal splitting; sum(shares)=amount; balances sum to zero including inactive historic members. No expense is created by merely clicking an external contact.

The server sets the immutable payerMemberId from the current active Trip membership. The stored payer owns the expense even if a different member originally entered it. Use [US015](us-015-record-shared-expenses/spec.md) for write permissions. Preserve existing inactive participant references on edits without adding new inactive participants.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). Provider profiles and owned listings are specified separately in [Provider Management](../provider-management/data-model.md); they never grant private Trip access. Reservation, Slot inventory and Booking-verification models remain excluded.
Requests/results are defined in [the contract](contracts/openapi.json).
