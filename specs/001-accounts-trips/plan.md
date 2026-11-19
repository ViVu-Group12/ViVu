# Technical Plan: Accounts and Trip Planning

## Context

FR01–FR06; WBS 1.6–1.8. Target Sprint 1, Weeks 10–11. None. Provides Trip and membership foundations for features 002–003.

## Architecture

Proposed React/TypeScript client, NestJS modular backend and PostgreSQL. Stack
approval remains OP01. Follow [architecture](../../docs/design/architecture.md),
[constitution](../../.specify/memory/constitution.md) and [research decisions](research.md).

## Data and Integrity

User has unique emailNormalized and role. Session stores tokenHash/expiry/revocation. Trip has ownerId, dates, timezone, budget and version. TripMember has unique(tripId,userId) with one active Owner. TripDay has unique(tripId,date). Activity references its day and has startAt/endAt/version. Trip creation and Owner membership are one transaction; date edits never strand Activities.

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
unit, real-PostgreSQL integration and E2E checks from T01–T05; AC01–AC05. No tests have been
run for an application implementation. Record actual results before accepting.

## Rollout

Create incremental migrations and repeatable seed data. Verify fresh startup and
upgrade from previous sprint data. Back up before staging migrations and use the
team's rehearsed recovery procedure when a release fails.
