# Tasks: Trip Collaboration and Shared Expenses

Status: planned. None of these tasks is reported as implemented.

## Design and Setup

- [ ] T001 Confirm BR19–BR24, BR28–BR30; OP06–OP07, OP10 with PO/BA; record approval or remaining questions.
- [ ] T002 Agree the [contract](contracts/openapi.json), [data model](data-model.md), migrations and policy boundaries.

## Story Implementation and Verification

### US01 — Invite Travelers to my Trip

- [ ] T003 [US01] Implement server behavior and resource authorization for FR16–FR17.
- [ ] T004 [US01] Implement UI loading, empty, success and error paths for invite travelers to my trip.
- [ ] T005 [US01] Verify all US01-AC scenarios and record build, actual result and evidence.

### US02 — Enforce member permissions

- [ ] T006 [US02] Implement server behavior and resource authorization for FR18.
- [ ] T007 [US02] Implement UI loading, empty, success and error paths for enforce member permissions.
- [ ] T008 [US02] Verify all US02-AC scenarios and record build, actual result and evidence.

### US03 — Record budget and shared expenses

- [ ] T009 [US03] Implement server behavior and resource authorization for FR19, FR22.
- [ ] T010 [US03] Implement UI loading, empty, success and error paths for record budget and shared expenses.
- [ ] T011 [US03] Verify all US03-AC scenarios and record build, actual result and evidence.

### US04 — See accurate shares and balances

- [ ] T012 [US04] Implement server behavior and resource authorization for FR20–FR22.
- [ ] T013 [US04] Implement UI loading, empty, success and error paths for see accurate shares and balances.
- [ ] T014 [US04] Verify all US04-AC scenarios and record build, actual result and evidence.

## Integration and Handover

- [ ] T015 Run T12–T15; AC10–AC11; update [quickstart](quickstart.md) with actual runnable commands once code exists.
- [ ] T016 Review regressions and migration upgrades; no unresolved Critical/High defects.
- [ ] T017 Demonstrate Sprint 3, Weeks 14–15; update FR/story/task/test traceability.

## Dependencies

Feature 001 Trip/membership model. Booking integration is independent; no automatic Expense is created.

Complete design/setup before schema and API work. Story implementation precedes its
UI integration/evidence task. Independent story tasks may be scheduled concurrently
by the team after their prerequisites are satisfied.
