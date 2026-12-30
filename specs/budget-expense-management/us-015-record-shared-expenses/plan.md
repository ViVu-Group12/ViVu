# Plan for US015 Record budget and shared expenses

## Scope
Implement only [this story](spec.md) under FR19, FR22. Priority P1; delivery: Sprint 3, Weeks 14–15.

## Architecture & Interfaces
- System architecture & delivery rules: [architecture](../../_shared/design/architecture.md) and [working-with-specs](../../_shared/working-with-specs.md).
- Entity constraints: [data model](../data-model.md).
- API contract: [OpenAPI contract](../contracts/openapi.json).

## Verification Target
Save amount/payer/participants, invalid sets, over-budget and Viewer writes.
Run all US015-AC scenarios and track tasks in [tasks.md](tasks.md).

## Issue #99 · Trip budget projection

Project the nullable budget limit as decimal VND digits on authorized trip reads. Sum configured limits across all trip pages and tabs with integer arithmetic. Currency and equal participant splitting are fixed. The existing Owner-only expense panel retains write authority.
