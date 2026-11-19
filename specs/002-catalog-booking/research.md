# Research and Proposed Decisions: Provider Catalog and Capacity-safe Booking

This records design reasoning, not completed experiments or approved decisions.

## Inputs

- Topic Proposal.docx: product vision and roles.
- ViVu Agile Plan: FR07–FR15; WBS 2.3–2.6 and Sprint 2, Weeks 12–13.
- [Open points](../../docs/business/open-points.md): BR09–BR18, BR27–BR29; OP03–OP05, OP09.

## Proposed Approach

Service belongs to Provider and has publication state and integer-VND price. Slot belongs to Service with startAt/endAt/capacity/reserved/isOpen. Booking belongs to Traveler and Slot and snapshots quote/time. IdempotencyRecord is unique(userId,operation,key). reserved equals quantities in CONFIRMED/COMPLETED; CANCELLED releases once. Service → Slot → Booking is the standard resource lock order.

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
