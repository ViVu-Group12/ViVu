# Plan for US013 Invite Travelers to my Trip

## Scope
Implement only [this story](spec.md) under FR16–FR17. Priority P1; delivery: Sprint 3, Weeks 14–15.

## Architecture & Interfaces
- System architecture & delivery rules: [architecture](../../_shared/design/architecture.md) and [working-with-specs](../../_shared/working-with-specs.md).
- Entity constraints: [data model](../data-model.md).
- API contract: [OpenAPI contract](../contracts/openapi.json).

## Verification Target
Accept a code with a matching verified email and reject expired, revoked, reused and wrong-email invitations.
Run all US013-AC scenarios and track tasks in [tasks.md](tasks.md).

## Issue #87 (US013-AC05)

Keep invitations in the saved Trip’s Group panel. Show the route from My Trips and explain manual code sharing on both create and edit. Reuse the owner-only invitation endpoint without changing its contract.
