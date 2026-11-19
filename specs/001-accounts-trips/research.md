# Research and Proposed Decisions: Accounts and Trip Planning

This records design reasoning, not completed experiments or approved decisions.

## Inputs

- Topic Proposal.docx: product vision and roles.
- ViVu Agile Plan: FR01–FR06; WBS 1.6–1.8 and Sprint 1, Weeks 10–11.
- [Open points](../../docs/business/open-points.md): BR01–BR08; OP01–OP02.

## Proposed Approach

User has unique emailNormalized and role. Session stores tokenHash/expiry/revocation. Trip has ownerId, dates, timezone, budget and version. TripMember has unique(tripId,userId) with one active Owner. TripDay has unique(tripId,date). Activity references its day and has startAt/endAt/version. Trip creation and Owner membership are one transaction; date edits never strand Activities.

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
