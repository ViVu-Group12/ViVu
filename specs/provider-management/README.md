# Provider Management

Scope status: **ACTIVE**. User-confirmed addition, 5 December 2026, [issue #37](https://github.com/VuxLaan156/ViVu/issues/37). Authority: [scope amendment](../_shared/business/scope-update.md).

| Story | Goal | Status | Priority |
|---|---|---|---|
| [US022](us-022-manage-provider-profile/spec.md) | Manage a Provider profile | ACTIVE | P1 |
| [US023](us-023-manage-owned-service-listings/spec.md) | Manage owned service listings | ACTIVE | P1 |
| [US024](us-024-submit-listings-view-decisions/spec.md) | Submit listings and view decisions | ACTIVE | P1 |

Every story owns its spec.md, plan.md, tasks.md and requirements checklist. Shared [model](data-model.md), [research](research.md) and [draft API](contracts/openapi.json) define proposed implementation interfaces. Sprint 3, Weeks 14-15. Estimates and team capacity are not approved. No implementation, deployment or passing application tests are claimed.

Provider/Admin workflows extend the catalog and review visibility rules. They do not restore withdrawn US008/US010-US012 or introduce booking, availability inventory, checkout or payment. Public registration still assigns Traveler server-side. Admin assignment and private-evidence access require separate explicit authorization.
