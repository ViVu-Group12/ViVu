# Plan for US003 Create and view a private Trip

## Scope
Implement only [this story](spec.md) under FR03. Priority P1; delivery: Sprint 1, Weeks 10–11.

## Architecture & Interfaces
- System architecture & delivery rules: [architecture](../../_shared/design/architecture.md) and [working-with-specs](../../_shared/working-with-specs.md).
- Entity constraints: [data model](../data-model.md).
- API contract: [OpenAPI contract](../contracts/openapi.json).

## Verification Target
Create Trip, refresh and query from a different account.
Run all US003-AC scenarios and track tasks in [tasks.md](tasks.md).

## Issue #103 · Working trip form actions

Limit the form to direct creation and US004 edits. New days start empty. Keep discovery in Explore and preserve existing activities on edit under the current date rules. No import contract exists.
