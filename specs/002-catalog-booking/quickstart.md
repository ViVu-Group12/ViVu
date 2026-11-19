# Verification Guide: Provider Catalog and Capacity-safe Booking

## Prerequisites

Application code, environment setup and automated test commands do not yet exist
in this repository. This is a scenario guide, not a claim that an application can
currently be started. Follow the implementation README when it is added.

Seed the user roles and domain records required below in an isolated environment.
Use a controllable test clock for time boundaries, not a system-clock change.

## Story Scenarios

### US01 — Publish my travel services

Create draft/Slot, publish, archive and try a foreign Provider edit.

Verify every US01-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US02 — Discover published services

Search seeded published/draft Services with filters and sorting.

Verify every US02-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US03 — Reserve places reliably

Two distinct requests contend for one last place; retry a successful request key.

Verify every US03-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US04 — Track and cancel my Booking

Read from a foreign user, cancel before/at start and repeat cancel.

Verify every US04-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

### US05 — Complete fulfilled bookings

Complete at end; reject early, cancelled and foreign-provider attempts.

Verify every US05-AC scenario in [spec.md](spec.md); record expected versus
actual result and the exact commit/build.

## Evidence

Run project cases T06–T11; AC06–AC09. Record environment, seed, runner, date, commands,
actual outcomes and bug/evidence links. All cases begin as Not Run. Use real
PostgreSQL for concurrency/constraint claims and browser E2E for full user flows.
