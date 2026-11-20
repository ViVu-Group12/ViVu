> Scope precedence: [Current product scope](business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# ViVu Travel Planning and Booking Platform
*Software Engineering project, Group 12. A web application for individual and group travel.*
## 1. Project at a glance
- Product: one web application for trip itineraries, collaborative planning, tour and activity reservations, shared expenses and verified reviews.
- Goals: simplify travel planning, keep group permissions explicit, prevent overbooking and make shared costs traceable.
- Users: Traveler, Service Provider and Administrator. Owner, Editor and Viewer are trip-specific permissions, not additional system roles.
- Delivery: preparation in Week 9, three two-week sprints in Weeks 10–15, and final acceptance in Week 16.
- MVP: simulated checkout, equal expense splitting and a deployable integrated demonstration. Basic Provider/Admin dashboards are optional.
## 2. Team members
| Member | Student ID |
|---|---|
| Đặng Vũ Lân | 202417157 |
| Nguyễn Thành Luân | 202417161 |
| Dương Minh Quân | 202417183 |
| Lê Sỹ Nhật Minh | 202417168 |
| Nguyễn Đình Khôi | 202417146 |
| Phạm Trung Kiên | 202417149 |
| Đặng Vũ Nhật Minh | 202417169 |
Individual Scrum and technical assignments have not been specified in the supplied project files.
## 3. Stakeholders
| Stakeholder | Goals and concerns | Decision scope |
|---|---|---|
| Travelers | Clear plans, available services, private records and correct costs | Their own trips and bookings |
| Service Providers | Accurate availability and manageable reservations | Their own services and fulfillment |
| Trip members | Predictable editing rights and transparent shares | Permissions granted for each trip |
| Administrators | Stable role boundaries and operational visibility | Defined administration functions |
| Project team and PO | Deliver a coherent, testable MVP | Proposed scope and implementation decisions |
| Instructor | Assess principal use cases and SDLC evidence | Course assessment criteria |
## 4. Stakeholder conflicts
Travelers prefer flexible cancellations; Providers need stable capacity. The proposed MVP permits cancellation before the slot starts. Group members want convenient expense entry; the proposed first release restricts financial edits to the Owner. The team must balance feature breadth against reliable integration: testing and core flows take precedence over dashboards.
## 5. Document map and baseline
The tabs follow the reference specification: business scope, rules, functionalities, open points, Sprint 0 analysis, Sprint 1 specification and design, working guidance, diagrams, database and technical pipeline.
Sources: Topic Proposal.docx, sections 1–3; ViVu_12__Agile_Plan (1).xlsx, Agile Sprint Plan rows 2–32 and Deliverables & Review rows 2–5. The LMS document supplies the document structure only.
The proposal establishes the product vision; the Agile plan defines the narrower release scope. Detailed policies and technology choices not fixed by those sources are proposals pending team approval in Open Points. No approval, deployment URL or passing test result is implied by this specification. Week numbers refer to the course calendar.

## Planning scope clarification

Users choose the places and activities themselves. LLM assistance may suggest an order or a reasonable route only within that explicit selection. It must not choose new destinations, add or remove activities, generate a whole Trip from a free-form prompt, or save changes without an authorized user's explicit confirmation. Manual planning remains fully usable when assistance is unavailable.

See [BR31–BR32](business/business-rules.md) and [OP13](business/open-points.md). This correction does not independently redefine booking scope or add review summarization.
