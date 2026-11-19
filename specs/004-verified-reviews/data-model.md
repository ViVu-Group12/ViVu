# Data Model: Verified Service Reviews

## Entities

Review and read-only joins to Booking, AvailabilitySlot and Service.

## Ownership, Relations and Invariants

Review has id, unique bookingId, rating, content and createdAt. Author and Service are derived via Booking; the client cannot assign them. UNIQUE(bookingId) protects concurrency; CHECK rating in 1..5 protects its numeric domain. Application transaction verifies completed state and principal ownership.

## Storage Conventions

Use UUID keys, UTC instants, explicit date/timezone conversion and integer VND.
Preserve large integer precision when serializing JSON. Use foreign keys, unique
constraints and domain checks; service-layer checks cover roles and cross-row
business invariants. See the complete [dictionary](../../docs/design/database.md).

## Lifecycle and Retention

Apply [BR01–BR30](../../docs/business/business-rules.md) as relevant. Do not infer
cascade deletion of independent Bookings from Trip membership or planning data.
Migration tests must preserve existing records, not reset the staging database.
