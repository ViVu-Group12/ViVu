# Working with the Specs
## 1. What a feature folder is
A business feature lives at `specs/<feature>/` with a README and shared data/API artifacts. Each `us-xxx-<story>/` child contains one story in spec.md, its plan.md, tasks.md and a checklist. Browse [the feature index](../README.md). No CLI or assistant command installation is implied.
## 2. The steps for one feature
1. Select WBS/FR and resolve relevant Open Points.
2. Agree actors, main flow, failure paths and acceptance criteria.
3. Confirm API/schema, authorization and transaction design.
4. Implement a vertical UI–API–database slice with migrations and relevant tests.
5. Review code and update specification/diagrams when behavior changes.
6. Run acceptance tests on an identified build and demonstrate the increment.
## 3. With a coding assistant
Example task: Implement US019 under FR28 and BR33–BR34, preserve explicit evidence uncertainty and deterministic exclusions, and update contracts and story-specific tests. Review actual evidence before marking it complete. Specifications do not authorize unrelated external publishing or disclosure.
## 4. Who uses what
PO/BA maintains scope, rules, Open Points and acceptance. UX uses journeys and UI sketches. Frontend uses contracts, screens and error behavior. Backend/DBA uses entities, policies, states and transactions. QA uses traceability and test design. DevOps uses migration, configuration, CI and recovery guidance.
The team must allocate these responsibilities among its seven members; do not reuse the LMS team's named assignments.
## 5. Order of features
Accounts and trip persistence precede collaboration. Source-backed discovery precedes external contact; authorized source review text precedes summarization. Legacy Provider/booking stories remain retired; new Provider/Admin scope uses US022-US027, internal booking remains excluded, and review authoring is optional and requires no receipt/invoice, photo, booking or itinerary Activity. Optional uploads must not block submission without attachments; publication details remain pending. Membership precedes expense allocation. Dashboards follow stable core flows and must not displace regression testing.

## Planning scope correction

Implement FR26–FR27 only through trip-itinerary-management/us-007-suggest-selected-activity-order/US007. User-selected places and explicit confirmation are mandatory; free-form whole-trip generation is excluded. OP13 vendor/estimate/scheduling decisions remain open.

## Review requirement traceability

FR23/BR25 and US017 govern optional review submission; FR24/BR26 and US018 govern public rating eligibility. BR39 applies only to supplied attachments, and BR40 keeps those files private. FR30/BR36-BR38 and US021 govern summaries of authorized source review text, including reviews without attachments. Update the constitution, scope/rules, story spec/plan/tasks/checklist, contract, model, diagrams, UI guidance and acceptance coverage together when these boundaries change. Keep stable story and scenario IDs and exactly one story per spec.md.
