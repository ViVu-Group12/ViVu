# Data Model: Accounts and Trip Planning

## Entities

User, Session, Trip, TripMember, TripDay and Activity.

## Ownership, Relations and Invariants

User has unique emailNormalized and role. Session stores tokenHash/expiry/revocation. Trip has ownerId, dates, timezone, budget and version. TripMember has unique(tripId,userId) with one active Owner. TripDay has unique(tripId,date). Activity references its day and has startAt/endAt/version. Trip creation and Owner membership are one transaction; date edits never strand Activities.

## Storage Conventions

Use UUID keys, UTC instants, explicit date/timezone conversion and integer VND.
Preserve large integer precision when serializing JSON. Use foreign keys, unique
constraints and domain checks; service-layer checks cover roles and cross-row
business invariants. See the complete [dictionary](../../docs/design/database.md).

## Lifecycle and Retention

Apply [BR01–BR30](../../docs/business/business-rules.md) as relevant. Do not infer
cascade deletion of independent Bookings from Trip membership or planning data.
Migration tests must preserve existing records, not reset the staging database.
