> WITHDRAWN: Removed Provider/internal booking scope; historical only, do not implement.
> Authority: [scope amendment](../../../docs/business/scope-update.md).

# Plan for US010 Reserve places reliably

## Scope

Implement only [this story](spec.md) under FR10–FR12, FR15. Priority P1; delivery: Sprint 2, Weeks 12–13.
Do not treat the feature's other stories as additional acceptance requirements.

## Architecture and Data

Follow [system architecture](../../../docs/design/architecture.md) and the feature
[data model](../data-model.md). Keep validation/resource policies in the backend;
controllers delegate business transactions to services and repositories. The
React/TypeScript, NestJS and PostgreSQL stack remains subject to OP01 approval.

## Interfaces and UI

Use the operations named in [spec.md](spec.md) from the shared
[OpenAPI contract](../contracts/openapi.json). Return explicit validation,
permission and conflict errors. Provide loading/empty/success/error UI states;
server authorization remains authoritative even when buttons are hidden.

## Verification

Two distinct requests contend for one last place; retry a successful request key.

Run all US010-AC scenarios. Use real PostgreSQL for transaction, constraint and
concurrency claims and E2E checks for the UI flow. Results remain Not Run until
actual evidence is captured. Follow [tasks.md](tasks.md) for story-scoped work.

## Integration and Delivery

Confirm shared decisions and migrations before starting. Use repeatable seed,
incremental migrations and prior-data upgrade checks; never reset staging as an
upgrade strategy. Record cross-story dependencies in the feature README.
