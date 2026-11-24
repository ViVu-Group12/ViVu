# User Management

Scope status: **ACTIVE**. Authority: [current product scope](../_shared/business/scope-update.md).

| Story | Goal | Status | Priority |
|---|---|---|---|
| [US001](us-001-register-account/spec.md) | Register and verify a Traveler account | ACTIVE | P1 |
| [US002](us-002-manage-session/spec.md) | Password/Google sign-in, profile and sign-out | ACTIVE | P1 |

Each story has one spec.md, plan.md and tasks.md. The [approved design](rebuild-design.md)
records actual user choices, including optimistic version retries and name/password rules.
Shared [data model](data-model.md), [research](research.md) and [contract](contracts/openapi.json)
apply to these stories. Read [startup/integration](implementation.md),
[provider setup](gmail-setup.md) and [fresh acceptance evidence](acceptance-evidence.md).

US001 owns shared setup, crypto, migrations, registration and verification. US002
consumes that setup for sessions, Google identity and profile operations. New main's
apps/* workspaces and Trip behavior are preserved; real account sessions replace the
public demo token. Account roles remain separate from Trip permissions. Source tests
and screenshots are fresh; historical acceptance results were not reused.
