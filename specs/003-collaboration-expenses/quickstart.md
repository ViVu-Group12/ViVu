# Verification Guide: Trip Collaboration and Shared Expenses

## Prerequisites

Application code, environment setup and automated test commands do not yet exist
in this repository. This is a scenario guide, not a claim that an application can
currently be started. Follow the implementation README when it is added.

Seed the user roles and domain records required below in an isolated environment.
Use a controllable test clock for time boundaries, not a system-clock change.

## Story Scenarios

### US01 — Invite Travelers to my Trip

Accept matching token/email and reject expired, revoked, reused and wrong-email invitations.

Verify every US01-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US02 — Enforce member permissions

Editor saves Activity; Viewer writes fail; removed member's next request fails.

Verify every US02-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US03 — Record budget and shared expenses

Save amount/payer/participants, invalid sets, over-budget and Viewer writes.

Verify every US03-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US04 — See accurate shares and balances

Allocate 100000/3 and 2/3; edit/delete Expense and deactivate a historical participant.

Verify every US04-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

## Evidence

Run project cases T12–T15; AC10–AC11. Record environment, seed, runner, date, commands,
actual outcomes and bug/evidence links. All cases begin as Not Run. Use real
PostgreSQL for concurrency/constraint claims and browser E2E for full user flows.
