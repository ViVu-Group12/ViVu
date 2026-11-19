# Research and Proposed Decisions: Verified Service Reviews

This records design reasoning, not completed experiments or approved decisions.

## Inputs

- Topic Proposal.docx: product vision and roles.
- ViVu Agile Plan: FR23–FR24; WBS 3.4 and Sprint 3, Weeks 14–15.
- [Open points](../../docs/business/open-points.md): BR25–BR26; OP08.

## Proposed Approach

Review has id, unique bookingId, rating, content and createdAt. Author and Service are derived via Booking; the client cannot assign them. UNIQUE(bookingId) protects concurrency; CHECK rating in 1..5 protects its numeric domain. Application transaction verifies completed state and principal ownership.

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
