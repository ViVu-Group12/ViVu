> HISTORICAL DELIVERY BASELINE: original weeks/WBS/SP are retained for traceability, not current feature commitments. Use [scope amendment](../business/scope-update.md) and [active inventory](../../specs/inventory.json). Re-estimate removed/replacement work before acceptance.

# Product Backlog
## Priority
Mandatory MVP flows take precedence over optional dashboards. Story points are copied from the Agile plan; statuses remain Not Started until implementation evidence exists.
## Week 9 Preparation
| WBS | SP | Responsible role | Task |
|---|---|---|---|
| 0.1 | 2 | PO and BA | Identify personas, journeys and trip/booking rules |
| 0.2 | 2 | Scrum Master and team | Prioritize backlog, assign roles and choose toolchain |
## Sprint 1 Weeks 10–11
| WBS | SP | Responsible role | Task |
|---|---|---|---|
| 1.1 | 3 | BA/PO | Refine at least six account, trip and itinerary stories |
| 1.2 | 5 | UX/Frontend | Prototype login, My Trips, trip detail and itinerary |
| 1.3 | 3 | Tech Lead | Define components, RBAC and API contracts |
| 1.4 | 5 | Backend/DBA | Create ERD v1, user/trip migrations and seed |
| 1.5 | 3 | DevOps/Fullstack | Set up Git, CI and runnable Compose skeleton |
| 1.6 | 8 | Fullstack | Implement authentication and role guards, FR01–FR02 |
| 1.7 | 13 | Fullstack | Implement Trip/Activity CRUD and overlap warning, FR03–FR06 |
| 1.8 | 5 | QA and team | Integrate and test traveler flow; review and retrospective |
## Sprint 2 Weeks 12–13
| WBS | SP | Responsible role | Task |
|---|---|---|---|
| 2.1 | 3 | UX/Frontend | Refine catalog, booking and Provider prototypes |
| 2.2 | 5 | Backend/Tech Lead | ERD v2, migrations, booking state and API contract |
| 2.3 | 8 | Fullstack | Provider service CRUD and slot capacity, FR07–FR08 |
| 2.4 | 8 | Fullstack | Published service search, filters and details, FR09 |
| 2.5 | 13 | Fullstack | Capacity-safe booking and transitions, FR10–FR15 |
| 2.6 | 8 | QA and team | Booking, authorization and parallel-request tests |
| 2.7 | 2 | Whole team | Review increment and reprioritize Sprint 3 |
## Sprint 3 Weeks 14–15
| WBS | SP | Responsible role | Task |
|---|---|---|---|
| 3.1 | 5 | UX/Tech Lead | Invitation/expense design, ERD v3 and sequences |
| 3.2 | 8 | Fullstack | Invitation and Owner/Editor/Viewer permissions, FR16–FR18 |
| 3.3 | 8 | Fullstack | Budget, expenses and equal splitting, FR19–FR22 |
| 3.4 | 5 | Fullstack | Verified reviews, FR23–FR24 |
| 3.5 | 3 | Fullstack | OPTIONAL Provider/Admin dashboard, FR25 |
| 3.6 | 8 | QA and team | Regression, security smoke and end-to-end tests |
| 3.7 | 5 | DevOps and team | Deploy staging, finalize README and review |
## Week 16 Final Acceptance
| WBS | SP | Responsible role | Task |
|---|---|---|---|
| 4.1 | 5 | Whole team | Conduct UAT, fix final defects and demonstrate |
| 4.2 | 3 | Whole team | Submit requirements, diagrams, tests and deployment guide |
## Release plan
Preparation 4 SP; Sprint 1 45 SP; Sprint 2 47 SP; Sprint 3 42 SP including 3 optional; final acceptance 8 SP. Total 146 SP, mandatory 143 SP. Dependencies: 1.6 follows architecture/schema/skeleton; 1.7 follows authentication; 2.3–2.5 follow ERD v2; membership precedes shared expenses; reviews depend on completed bookings. Every sprint ends with an integrated demonstration and updated evidence.

## Scope update pending estimation

Add a bounded assistance story: select existing day Activities → request order/route preview → explicitly accept or reject. Traceability: trip-itinerary-management/us-007-suggest-selected-activity-order/US007, FR26–FR27, BR31–BR32.

The original 146 SP (143 mandatory) remain historical source estimates. This new story has no assigned WBS, sprint or story points until the team refines capacity. Autonomous destination choice and whole-trip generation are excluded.
