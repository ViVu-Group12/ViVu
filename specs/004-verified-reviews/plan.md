# Technical Plan: Verified Service Reviews

## Context

FR23–FR24; WBS 3.4. Target Sprint 3, Weeks 14–15. Feature 002 Booking lifecycle, including Provider completion.

## Architecture

Proposed React/TypeScript client, NestJS modular backend and PostgreSQL. Stack
approval remains OP01. Follow [architecture](../../docs/design/architecture.md),
[constitution](../../.specify/memory/constitution.md) and [research decisions](research.md).

## Data and Integrity

Review has id, unique bookingId, rating, content and createdAt. Author and Service are derived via Booking; the client cannot assign them. UNIQUE(bookingId) protects concurrency; CHECK rating in 1..5 protects its numeric domain. Application transaction verifies completed state and principal ownership.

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
unit, real-PostgreSQL integration and E2E checks from T16; AC12. No tests have been
run for an application implementation. Record actual results before accepting.

## Rollout

Create incremental migrations and repeatable seed data. Verify fresh startup and
upgrade from previous sprint data. Back up before staging migrations and use the
team's rehearsed recovery procedure when a release fails.
