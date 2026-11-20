> HISTORICAL DELIVERY BASELINE: original weeks/WBS/SP are retained for traceability, not current feature commitments. Use [scope amendment](../business/scope-update.md) and [active inventory](../../specs/inventory.json). Re-estimate removed/replacement work before acceptance.

# Feasibility Report
## 1. Client and background
Group 12 proposes ViVu for individual and group travelers and service providers. No external commercial client or appointed representative is named in the source. The team PO should coordinate scope decisions, and instructor acceptance criteria should be confirmed.
## 2. Scope
Deliver accounts, private itineraries, Provider catalog/slots, simulated reservations, invitations, equal expense splitting and verified reviews. Optional dashboards must not threaten release quality.
## 3. Benefits
ViVu reduces fragmentation between itinerary notes, booking records and shared expense calculations. Providers gain visibility over available places and reservations. These are expected benefits; no user-study or financial result has been measured.
## 4. Technical feasibility
A modular web application with a relational database can support the proposed domain. Transactional booking allocation and resource-level authorization are the principal technical risks. Simulated checkout and copyable invitations avoid payment and email service dependencies.
## 5. Resources and effort budget
Seven team members work through preparation in W9, delivery in W10–W15 and acceptance in W16. Source estimates total 146 story points including the optional 3-point dashboard; mandatory scope is 143 points. Story points are relative estimates, not person-hours. Velocity and member availability have not yet been established.
Hosting, storage, optional domain and CI costs depend on deployment choices. No monetary budget has been approved. Local Docker Compose is the fallback demonstration environment.
## 6. Outline plan and milestones
| Stage | Weeks | Evidence and decision gate |
|---|---|---|
| Preparation | 9 | Personas, scope, roles, repository and prioritized backlog |
| Sprint 1 | 10–11 | Authentication and persistent trip/activity flow |
| Sprint 2 | 12–13 | Provider publication, search, booking and last-slot race test |
| Sprint 3 | 14–15 | Invitations, expenses, reviews, regression and staging |
| Acceptance | 16 | UAT, reproducible build, SDLC report and final demonstration |
## 7. Progress monitoring and scope control
Track each WBS item with owner, status, dependencies and evidence. Review a working increment at each sprint end. Evaluate new requests against changes to business rules, schema, API, tests and delivery capacity. Defer optional dashboards before reducing booking or authorization testing.
## 8. Risks and fallback plans
| Risk | Mitigation and fallback |
|---|---|
| Excessive scope | Freeze MVP and defer optional work |
| Overbooking | Database transactions, consistent locks and concurrent integration tests |
| Private data exposure | Resource policies and negative access tests |
| Late integration | Agree API contracts early and demo vertical flows |
| Expense discrepancies | Integer money, deterministic remainder allocation and invariant tests |
| Migration/data loss | Incremental migrations, backups and restore rehearsal |
| Unavailable staging | Known working local Compose build with seed data |
## 9. Alternatives considered
Spreadsheets and chat tools reduce initial work but do not provide integrated authorization or atomic reservations. Microservices add deployment and consistency costs. A modular monolith offers explicit module ownership with one backend deployment.
## 10. Recommendation
Proceed with a modular monolith and prioritize correct private trips, reservation capacity and financial calculations. Reassess scope after the first measured sprint velocity and the Sprint 2 booking review.

## Bounded assistance feasibility addendum

Manual planning is the baseline and remains available without a model service. A failed, slow or malformed LLM response must not block editing or alter stored plans. Validate exactly the selected IDs and avoid promising globally optimal routes or verified travel times without a routing data source. Vendor, cost, latency budget and sprint allocation require OP13 decisions. The correction introduces no approved budget or velocity claim.
