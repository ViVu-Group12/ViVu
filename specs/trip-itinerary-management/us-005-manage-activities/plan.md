# Plan for US005 Manage daily activities

## Scope
Implement only [this story](spec.md) under FR04. Priority P1; delivery: Sprint 1, Weeks 10–11.

## Architecture & Interfaces
- System architecture & delivery rules: [architecture](../../_shared/design/architecture.md) and [working-with-specs](../../_shared/working-with-specs.md).
- Entity constraints: [data model](../data-model.md).
- API contract: [OpenAPI contract](../contracts/openapi.json).

## Verification Target
Save valid Activity then attempt a foreign TripDay, inverted time and Viewer request.
Run all US005-AC scenarios and track tasks in [tasks.md](tasks.md).

## Issue #88 (US005-AC09)

Use the existing timeline scroll container for the day body (compact road distances, ordering controls, previews, and activities) with a desktop sticky horizontal day selector. Keep header/tabs and a compact single-row action footer outside it, and allow mobile (`<= 760px`) panels to expand without a 360px inner scroll clip.
