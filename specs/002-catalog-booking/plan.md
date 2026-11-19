# Technical Plan: Provider Catalog and Capacity-safe Booking

## Context

FR07–FR15; WBS 2.3–2.6. Target Sprint 2, Weeks 12–13. Feature 001 provides authentication and user roles. Does not require a Trip link.

## Architecture

Proposed React/TypeScript client, NestJS modular backend and PostgreSQL. Stack
approval remains OP01. Follow [architecture](../../docs/design/architecture.md),
[constitution](../../.specify/memory/constitution.md) and [research decisions](research.md).

## Data and Integrity

Service belongs to Provider and has publication state and integer-VND price. Slot belongs to Service with startAt/endAt/capacity/reserved/isOpen. Booking belongs to Traveler and Slot and snapshots quote/time. IdempotencyRecord is unique(userId,operation,key). reserved equals quantities in CONFIRMED/COMPLETED; CANCELLED releases once. Service → Slot → Booking is the standard resource lock order.

## Interfaces

[OpenAPI contract](contracts/openapi.json) is the proposed API boundary. Use
`/api/v1`, server sessions, JSON error codes and explicit resource policies.
Reject invalid input before mutation and recheck mutable state in transactions.
Never trust a client-supplied actor or owner ID.

## UI and Integration

Use [UI sketches](../../docs/design/ui-sketches.md) and the feature's user stories.
Every mutation needs loading/success/error states and recovery from conflict or
lost responses. Server authorization remains authoritative when controls are hidden.

## Verification and Delivery

Trace each [task](tasks.md) to its story and acceptance scenarios. Run applicable
unit, real-PostgreSQL integration and E2E checks from T06–T11; AC06–AC09. No tests have been
run for an application implementation. Record actual results before accepting.

## Rollout

Create incremental migrations and repeatable seed data. Verify fresh startup and
upgrade from previous sprint data. Back up before staging migrations and use the
team's rehearsed recovery procedure when a release fails.
