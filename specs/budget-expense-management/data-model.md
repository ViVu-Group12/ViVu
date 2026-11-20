# budget-expense-management Shared Data Model

Trip budget, Expense and ExpenseShare. Same-Trip payer/participants; integer VND; deterministic equal splitting; sum(shares)=amount; balances sum to zero including inactive historic members. No expense is created by merely clicking an external contact.

Follow the [database design](../../docs/design/database.md) and
[scope amendment](../../docs/business/scope-update.md). No Provider, reservation,
Slot inventory or Booking-verification model is part of active implementation.
Requests/results are defined in [the contract](contracts/openapi.json).
