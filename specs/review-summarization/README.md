# Review Summarization

Scope status: **ACTIVE**. Authority:
[current product scope](../_shared/business/scope-update.md).

| Story | Goal | Status | Priority |
|---|---|---|---|
| [US021](us-021-summarize-highlight-reviews/spec.md) | Summarize reviews and highlight important positive and negative details | ACTIVE | P1 |

Every `us-xxx-<story>/` folder contains one story in spec.md, its plan.md, tasks.md
and a requirements checklist. Shared [data model](data-model.md),
[research](research.md) and [contract](contracts/openapi.json) apply only within
the stated scope status. Withdrawn/blocked records are traceability only, not
implementation authorization. New/replacement estimates remain pending.


Optional review integration: US017 stores Review → ReviewAttachment → private ReviewEvidenceAsset, linked to the author and discovery record. US018 reads eligible public reviews and aggregates. Reviews are optional and require no proof or matching itinerary Activity; optional attachments do not determine review eligibility or establish authenticity. Private attachments are excluded from public reads and US021 inputs. Publication policy and authorized evidence-review roles remain open; visibility changes invalidate aggregates and summary evidence.
