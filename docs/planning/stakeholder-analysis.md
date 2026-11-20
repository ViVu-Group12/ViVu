> HISTORICAL DELIVERY BASELINE: original weeks/WBS/SP are retained for traceability, not current feature commitments. Use [scope amendment](../business/scope-update.md) and [active inventory](../../specs/inventory.json). Re-estimate removed/replacement work before acceptance.

# Stakeholder and Viewpoint Analysis
## 1. Stakeholders
Travelers are the primary demand-side users. Providers control their offerings and fulfillment. Trip Owners coordinate group access and expenses; Editors and Viewers operate within assigned trip permissions. Admin maintains a separate system role. PO, developers, UX, QA and DevOps produce the increment; the instructor evaluates the course submission.
## 2. Viewpoints
| Viewpoint | Main need | Evidence of success |
|---|---|---|
| Individual Traveler | Reliable itinerary and booking records | Auth, trip CRUD and reservation flow |
| Group Owner | Controlled membership and reconciled expenses | Editor/Viewer tests and zero-sum balances |
| Group participant | Predictable permissions and fair allocations | Read/write boundaries and visible shares |
| Provider | Accurate capacity and own-resource control | Last-slot test and ownership checks |
| Maintainer | Reproducible deployment and diagnosable errors | CI, migrations, logs and startup guide |
| Instructor | Traceable requirements and functioning use cases | FR–WBS–test mapping and demo |
## 3. Conflicts and proposed resolutions
Cancellation flexibility versus Provider predictability is addressed by the proposed pre-start cutoff. Editing convenience versus financial accountability is addressed by Owner-only financial changes. Feature breadth versus release confidence is addressed through the optional dashboard boundary. All unresolved policies remain listed in Open Points.
