# Tasks for US018 View place reviews and ratings

- [ ] T001 [US018] Resolve affected file, publication, retention and repeat-review decisions with recorded owners.
- [x] T002 [US018] Implement the story's API and persistence/access rules without booking dependencies.
- [x] T003 [US018] Implement public review and rating success, unrated, empty, failure and retry states without requiring proof or an itinerary Activity.
- [x] T004 [US018] Verify every US018-AC scenario and record actual build/results, including privacy and aggregate invalidation.
- [x] T005 [US018] Implement and verify US018-AC06 through US018-AC08 with Admin approval/moderation fixtures, current eligibility/version checks and recorded actual outcomes.
- [x] T006 [US018] Issue #89 (`US018-AC09`): resolve curated destinations to unambiguous live catalog UUIDs, route unmatched/ambiguous lookups to Explore, handle `401` session expiry across active lookup/review/summary flows, ignore abandoned lookups, and verify with seeded PostgreSQL browser coverage.

Acceptance evidence: [Application test results](../acceptance-evidence.md)

## Issue #89 (US018-AC09)

Verify Hoi An read and optional submission controls, missing and ambiguous matches, failed requests and a destination change during loading in DestinationReviews.spec.tsx and create-trip.spec.ts. Verify 401 handling and use a seeded PostgreSQL record for the Hoi An journey.
