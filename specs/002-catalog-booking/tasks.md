# Tasks: Provider Catalog and Capacity-safe Booking

Status: planned. None of these tasks is reported as implemented.

## Design and Setup

- [ ] T001 Confirm BR09–BR18, BR27–BR29; OP03–OP05, OP09 with PO/BA; record approval or remaining questions.
- [ ] T002 Agree the [contract](contracts/openapi.json), [data model](data-model.md), migrations and policy boundaries.

## Story Implementation and Verification

### US01 — Publish my travel services

- [ ] T003 [US01] Implement server behavior and resource authorization for FR07–FR08.
- [ ] T004 [US01] Implement UI loading, empty, success and error paths for publish my travel services.
- [ ] T005 [US01] Verify all US01-AC scenarios and record build, actual result and evidence.

### US02 — Discover published services

- [ ] T006 [US02] Implement server behavior and resource authorization for FR09.
- [ ] T007 [US02] Implement UI loading, empty, success and error paths for discover published services.
- [ ] T008 [US02] Verify all US02-AC scenarios and record build, actual result and evidence.

### US03 — Reserve places reliably

- [ ] T009 [US03] Implement server behavior and resource authorization for FR10–FR12, FR15.
- [ ] T010 [US03] Implement UI loading, empty, success and error paths for reserve places reliably.
- [ ] T011 [US03] Verify all US03-AC scenarios and record build, actual result and evidence.

### US04 — Track and cancel my Booking

- [ ] T012 [US04] Implement server behavior and resource authorization for FR13–FR15.
- [ ] T013 [US04] Implement UI loading, empty, success and error paths for track and cancel my booking.
- [ ] T014 [US04] Verify all US04-AC scenarios and record build, actual result and evidence.

### US05 — Complete fulfilled bookings

- [ ] T015 [US05] Implement server behavior and resource authorization for FR13–FR14.
- [ ] T016 [US05] Implement UI loading, empty, success and error paths for complete fulfilled bookings.
- [ ] T017 [US05] Verify all US05-AC scenarios and record build, actual result and evidence.

## Integration and Handover

- [ ] T018 Run T06–T11; AC06–AC09; update [quickstart](quickstart.md) with actual runnable commands once code exists.
- [ ] T019 Review regressions and migration upgrades; no unresolved Critical/High defects.
- [ ] T020 Demonstrate Sprint 2, Weeks 12–13; update FR/story/task/test traceability.

## Dependencies

Feature 001 provides authentication and user roles. Does not require a Trip link.

Complete design/setup before schema and API work. Story implementation precedes its
UI integration/evidence task. Independent story tasks may be scheduled concurrently
by the team after their prerequisites are satisfied.
