# Admin Moderation

Scope status: **ACTIVE**. User-confirmed addition, 5 December 2026, [issue #37](https://github.com/VuxLaan156/ViVu/issues/37). Authority: [scope amendment](../_shared/business/scope-update.md).

| Story | Goal | Status | Priority |
|---|---|---|---|
| [US025](us-025-approve-provider-profiles/spec.md) | Approve or reject Provider profiles | ACTIVE | P1 |
| [US026](us-026-approve-moderate-listings/spec.md) | Approve and moderate service listings | ACTIVE | P1 |
| [US027](us-027-moderate-reviews/spec.md) | Moderate reviews and refresh public feedback | ACTIVE | P1 |

Every story owns its spec.md, plan.md, tasks.md and requirements checklist. Shared [model](data-model.md), [research](research.md) and [draft API](contracts/openapi.json) define proposed implementation interfaces. Sprint 3, Weeks 14-15. Estimates and team capacity are not approved. No implementation, deployment or passing application tests are claimed.

Provider/Admin workflows extend the catalog and review visibility rules. They do not restore withdrawn US008/US010-US012 or introduce booking, availability inventory, checkout or payment. Public registration still assigns Traveler server-side. Admin assignment and private-evidence access require separate explicit authorization.
