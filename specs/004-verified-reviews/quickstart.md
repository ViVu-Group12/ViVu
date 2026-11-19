# Verification Guide: Verified Service Reviews

## Prerequisites

Application code, environment setup and automated test commands do not yet exist
in this repository. This is a scenario guide, not a claim that an application can
currently be started. Follow the implementation README when it is added.

Seed the user roles and domain records required below in an isolated environment.
Use a controllable test clock for time boundaries, not a system-clock change.

## Story Scenarios

### US01 — Review my completed Booking

Submit one valid Review; reject foreign/noncompleted Booking and concurrent duplicates.

Verify every US01-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US02 — See verified service ratings

Read Service with no Reviews then with ratings 4 and 5.

Verify every US02-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

## Evidence

Run project cases T16; AC12. Record environment, seed, runner, date, commands,
actual outcomes and bug/evidence links. All cases begin as Not Run. Use real
PostgreSQL for concurrency/constraint claims and browser E2E for full user flows.
