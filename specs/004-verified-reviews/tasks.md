# Tasks: Verified Service Reviews

Status: planned. None of these tasks is reported as implemented.

## Design and Setup

- [ ] T001 Confirm BR25–BR26; OP08 with PO/BA; record approval or remaining questions.
- [ ] T002 Agree the [contract](contracts/openapi.json), [data model](data-model.md), migrations and policy boundaries.

## Story Implementation and Verification

### US01 — Review my completed Booking

- [ ] T003 [US01] Implement server behavior and resource authorization for FR23.
- [ ] T004 [US01] Implement UI loading, empty, success and error paths for review my completed booking.
- [ ] T005 [US01] Verify all US01-AC scenarios and record build, actual result and evidence.

### US02 — See verified service ratings

- [ ] T006 [US02] Implement server behavior and resource authorization for FR24.
- [ ] T007 [US02] Implement UI loading, empty, success and error paths for see verified service ratings.
- [ ] T008 [US02] Verify all US02-AC scenarios and record build, actual result and evidence.

## Integration and Handover

- [ ] T009 Run T16; AC12; update [quickstart](quickstart.md) with actual runnable commands once code exists.
- [ ] T010 Review regressions and migration upgrades; no unresolved Critical/High defects.
- [ ] T011 Demonstrate Sprint 3, Weeks 14–15; update FR/story/task/test traceability.

## Dependencies

Feature 002 Booking lifecycle, including Provider completion.

Complete design/setup before schema and API work. Story implementation precedes its
UI integration/evidence task. Independent story tasks may be scheduled concurrently
by the team after their prerequisites are satisfied.
