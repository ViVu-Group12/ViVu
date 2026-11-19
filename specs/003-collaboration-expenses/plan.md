# Technical Plan: Trip Collaboration and Shared Expenses

## Context

FR16–FR22; WBS 3.1–3.3. Target Sprint 3, Weeks 14–15. Feature 001 Trip/membership model. Booking integration is independent; no automatic Expense is created.

## Architecture

Proposed React/TypeScript client, NestJS modular backend and PostgreSQL. Stack
approval remains OP01. Follow [architecture](../../docs/design/architecture.md),
[constitution](../../.specify/memory/constitution.md) and [research decisions](research.md).

## Data and Integrity

Invitation stores normalized email, role, tokenHash, expiry and acceptance/revocation timestamps. TripMember retains active/inactive financial history. Expense references one Trip and payer member; shares reference participants from that Trip. amount>0, shares>=0, sum(shares)=amount. Balance=paid-share; include inactive members with history. Lock Trip → sorted members → Expense.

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
unit, real-PostgreSQL integration and E2E checks from T12–T15; AC10–AC11. No tests have been
run for an application implementation. Record actual results before accepting.

## Rollout

Create incremental migrations and repeatable seed data. Verify fresh startup and
upgrade from previous sprint data. Back up before staging migrations and use the
team's rehearsed recovery procedure when a release fails.
