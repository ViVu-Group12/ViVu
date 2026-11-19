# Working with the Specs
## 1. What a feature folder is
A feature folder groups user behavior, technical design, tasks, contracts and test evidence. Proposed folders are 001-accounts-trips, 002-catalog-bookings, 003-group-expenses and 004-verified-reviews. No CLI or assistant command installation is implied.
## 2. The steps for one feature
1. Select WBS/FR and resolve relevant Open Points.
2. Agree actors, main flow, failure paths and acceptance criteria.
3. Confirm API/schema, authorization and transaction design.
4. Implement a vertical UI–API–database slice with migrations and relevant tests.
5. Review code and update specification/diagrams when behavior changes.
6. Run acceptance tests on an identified build and demonstrate the increment.
## 3. With a coding assistant
Example task: Implement UC05 under FR10–FR15 and WBS 2.5, preserve capacity invariants, and update migration, API contract and concurrency tests. Review actual evidence before marking it complete. Specifications do not authorize unrelated external publishing or disclosure.
## 4. Who uses what
PO/BA maintains scope, rules, Open Points and acceptance. UX uses journeys and UI sketches. Frontend uses contracts, screens and error behavior. Backend/DBA uses entities, policies, states and transactions. QA uses traceability and test design. DevOps uses migration, configuration, CI and recovery guidance.
The team must allocate these responsibilities among its seven members; do not reuse the LMS team's named assignments.
## 5. Order of features
Accounts and trip persistence precede collaboration. Provider publication/slots precede discovery and booking. Booking completion precedes verified reviews. Membership precedes expense allocation. Dashboards follow stable core flows and must not displace regression testing.
