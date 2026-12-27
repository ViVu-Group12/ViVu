# Review and Rating

Scope status: **ACTIVE**. Authority: [current product scope](../_shared/business/scope-update.md).

| Story | Goal | Status | Priority |
|---|---|---|---|
| [US017](us-017-submit-review/spec.md) | Submit a review | ACTIVE | P1 |
| [US018](us-018-view-place-ratings/spec.md) | View place reviews and ratings | ACTIVE | P1 |

Each story contains spec.md, plan.md, tasks.md and a requirements checklist. Shared [data model](data-model.md), [research](research.md) and proposed [contract](contracts/openapi.json) define submission with optional attachments and public review reads. Reviews are optional; no receipt, invoice, photo or itinerary Activity is required. No internal booking or automatic verified-purchase claim is involved. Publication, attachment limits and retention still need explicit decisions. Historical contract is available in Git history only. Revised delivery estimates are pending.

Admin hide/restore is now specified by [US027](../admin-moderation/us-027-moderate-reviews/spec.md). Initial publication and private-evidence reviewer grants still require policy decisions. Rating and summary visibility must follow the current review-set version.
