# Data Model: Trip Collaboration and Shared Expenses

## Entities

Invitation, TripMember, Expense and ExpenseShare; Trip.budget.

## Ownership, Relations and Invariants

Invitation stores normalized email, role, tokenHash, expiry and acceptance/revocation timestamps. TripMember retains active/inactive financial history. Expense references one Trip and payer member; shares reference participants from that Trip. amount>0, shares>=0, sum(shares)=amount. Balance=paid-share; include inactive members with history. Lock Trip → sorted members → Expense.

## Storage Conventions

Use UUID keys, UTC instants, explicit date/timezone conversion and integer VND.
Preserve large integer precision when serializing JSON. Use foreign keys, unique
constraints and domain checks; service-layer checks cover roles and cross-row
business invariants. See the complete [dictionary](../../docs/design/database.md).

## Lifecycle and Retention

Apply [BR01–BR30](../../docs/business/business-rules.md) as relevant. Do not infer
cascade deletion of independent Bookings from Trip membership or planning data.
Migration tests must preserve existing records, not reset the staging database.
