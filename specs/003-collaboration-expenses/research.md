# Research and Proposed Decisions: Trip Collaboration and Shared Expenses

This records design reasoning, not completed experiments or approved decisions.

## Inputs

- Topic Proposal.docx: product vision and roles.
- ViVu Agile Plan: FR16–FR22; WBS 3.1–3.3 and Sprint 3, Weeks 14–15.
- [Open points](../../docs/business/open-points.md): BR19–BR24, BR28–BR30; OP06–OP07, OP10.

## Proposed Approach

Invitation stores normalized email, role, tokenHash, expiry and acceptance/revocation timestamps. TripMember retains active/inactive financial history. Expense references one Trip and payer member; shares reference participants from that Trip. amount>0, shares>=0, sum(shares)=amount. Balance=paid-share; include inactive members with history. Lock Trip → sorted members → Expense.

A modular monolith limits deployment complexity. Database constraints and explicit
transactions protect state and ownership rather than relying on UI controls.

## Alternatives

Keeping core records only in browser state loses persistence and reliable access
control. Independent read-then-write operations outside a transaction permit stale
updates and races. Adding external services or advanced scope before the mandatory
flows are stable increases delivery risk and is deferred.

## Questions to Resolve

Confirm the referenced OP decisions, final DTO field limits, numeric limits,
validation/error behavior and the chosen database-access library. Record actual
PO/Tech Lead approval and update spec, contract, model and tests together.
