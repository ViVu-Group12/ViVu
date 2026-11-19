# Verification Guide: Accounts and Trip Planning

## Prerequisites

Application code, environment setup and automated test commands do not yet exist
in this repository. This is a scenario guide, not a claim that an application can
currently be started. Follow the implementation README when it is added.

Seed the user roles and domain records required below in an isolated environment.
Use a controllable test clock for time boundaries, not a system-clock change.

## Story Scenarios

### US01 — Register an account

Register a unique email, then attempt its case/space variant and an Admin role.

Verify every US01-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US02 — Sign in and manage my session

Log in, call /me, update name, log out and retry the old session.

Verify every US02-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US03 — Create and view a private Trip

Create Trip, refresh and query from a different account.

Verify every US03-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US04 — Update or delete my Trip safely

Shorten Trip around an existing Activity, submit stale version and delete a Trip with independent Booking.

Verify every US04-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US05 — Manage daily activities

Save valid Activity then attempt a foreign TripDay, inverted time and Viewer request.

Verify every US05-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US06 — Understand and confirm overlapping activities

Compare 09:00–10:00 against 09:30–10:30 and adjacent 10:00–11:00.

Verify every US06-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

## Evidence

Run project cases T01–T05; AC01–AC05. Record environment, seed, runner, date, commands,
actual outcomes and bug/evidence links. All cases begin as Not Run. Use real
PostgreSQL for concurrency/constraint claims and browser E2E for full user flows.
