# Data Model: Provider Catalog and Capacity-safe Booking

## Entities

Service, AvailabilitySlot, Booking and IdempotencyRecord.

## Ownership, Relations and Invariants

Service belongs to Provider and has publication state and integer-VND price. Slot belongs to Service with startAt/endAt/capacity/reserved/isOpen. Booking belongs to Traveler and Slot and snapshots quote/time. IdempotencyRecord is unique(userId,operation,key). reserved equals quantities in CONFIRMED/COMPLETED; CANCELLED releases once. Service → Slot → Booking is the standard resource lock order.

## Storage Conventions

Use UUID keys, UTC instants, explicit date/timezone conversion and integer VND.
Preserve large integer precision when serializing JSON. Use foreign keys, unique
constraints and domain checks; service-layer checks cover roles and cross-row
business invariants. See the complete [dictionary](../../docs/design/database.md).

## Lifecycle and Retention

Apply [BR01–BR30](../../docs/business/business-rules.md) as relevant. Do not infer
cascade deletion of independent Bookings from Trip membership or planning data.
Migration tests must preserve existing records, not reset the staging database.
