# Current Test Plan and Review Gates

US001-US002 local acceptance passed with provider limits in [account evidence](../../user-management/acceptance-evidence.md); other application cases remain Not Run. Documentation validators do not execute them.
Trace tests to active stories in [inventory](../../inventory.json), not to
withdrawn internal-booking or superseded booking-gated review scenarios.

## Coverage

- US001–US002: email-first proof issuance/expiry/replay, no pre-signup User/password, verified Traveler registration, normalized duplicate races, rejected role injection, optimistic verification/resend conflicts, rolling quotas, failed/late mail, session rotation/revocation, Google claims/binding/replay and email-collision denial.
- US003–US007: private Trip/Activity access, dates, overlap confirmation, exact selected IDs,
  stale preview/version, explicit application and LLM-independent manual fallback.
- US009/US019: manual/visible interpreted filters, source provenance, hard exclusions,
  ambiguous/unknown ingredient/cross-contact evidence, no matches, injection, invalid IDs and outage.
- US020: valid HTTP(S)/call actions, missing/unsafe contacts and absence of reservation writes.
- US013–US016: invitation rights, revoked access, same-Trip constraints, integer remainder,
  historical shares, concurrent writes and reconciled balances.
- US017–US018: skip reviewing, submission without proof or itinerary Activity, optional foreign/unfinished proof, invalid files,
  submission retries, private evidence access, eligible-only counts/mean and summary invalidation.
- US021: important negative detail in positive reviews and important positive detail in negative
  reviews; no forced sentiment balance; mixed context, source IDs/excerpts, allegations,
  dates/conflicts, deduplicated coverage, injection, stale evidence and unavailable states.

## Disposition of Legacy IDs

T01–T05 are adapted to Traveler/manual planning; T06–T11 booking/Provider cases are
retired. T12–T15 remain collaboration/expense cases. T16 Booking-gated review is
superseded by US017–US018 optional-review scenarios. T17 optional Admin metrics and T19 performance need redesign; T18 access/
security and T20 reproducible delivery remain relevant. T21–T23 selected-order
cases remain active. New discovery/contact/summary evidence must reference the
specific US019/US020/US021-AC identifiers rather than inventing pass results.

## Execution Evidence

Record story/scenario ID, commit, environment, seed, runner, timestamp, expected
and actual result, status and evidence/bug. Require negative permissions, exact
financial invariants and no unauthorized model/contact writes. No unresolved
Critical/High defects at release. New load/cost/latency targets require agreement;
previous booking benchmark results cannot certify replacement flows.
