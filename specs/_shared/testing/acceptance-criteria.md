# Traveler Acceptance Coverage

Issue: [#1 — update traveler stories and testable acceptance criteria](https://github.com/VuxLaan156/ViVu/issues/1).
The linked spec.md files own the exact Given/When/Then scenarios; this is the execution index, not a second requirements source. US001-US002 local results are recorded in the [account evidence](../../user-management/acceptance-evidence.md). US005-US006 final local review results are recorded in the [scheduling evidence](../../trip-itinerary-management/acceptance-evidence.md); US009 and US020 partial local results are recorded in the [catalog evidence](../../service-discovery/acceptance-evidence.md) and [external-contact evidence](../../discovery-and-external-contact/acceptance-evidence.md). Other application acceptance remains Not Run in this index. US009 counts below describe the baseline story in this branch; the separate approved spec kit adds AC04–AC08, which remain unimplemented and unverified here.

## Scenario Inventory

| Story | Capability | Scenarios | Count | Execution |
|---|---|---|---|---|
| [US001](../../user-management/us-001-register-account/spec.md) | Register an account | US001-AC01–US001-AC10 | 10 | Local Pass; live Gmail Pending |
| [US002](../../user-management/us-002-manage-session/spec.md) | Sign in and manage my session | US002-AC01–US002-AC10 | 10 | Local Pass; live Google Pending |
| [US003](../../trip-itinerary-management/us-003-create-trip/spec.md) | Create and view a private Trip | US003-AC01–US003-AC07 | 7 | Not Run |
| [US004](../../trip-itinerary-management/us-004-update-delete-trip/spec.md) | Update or delete my Trip safely | US004-AC01–US004-AC07 | 7 | Not Run |
| [US005](../../trip-itinerary-management/us-005-manage-activities/spec.md) | Manage daily activities | US005-AC01–US005-AC08 | 8 | Local Pass on PostgreSQL 16.16; CI Pass for `c80dd9c` |
| [US006](../../trip-itinerary-management/us-006-confirm-overlaps/spec.md) | Understand and confirm overlapping activities | US006-AC01–US006-AC07 | 7 | Local Pass on PostgreSQL 16.16; CI Pass for `c80dd9c` |
| [US007](../../trip-itinerary-management/us-007-suggest-selected-activity-order/spec.md) | Review an order for places I selected | US007-AC01–US007-AC07 | 7 | Not Run |
| [US009](../../service-discovery/us-009-discover-services/spec.md) | Discover source-backed travel records | US009-AC01–US009-AC03 | 3 | Partial against approved scope; baseline AC01–AC03 Local Pass; Provider AC04–AC08 and shared US019 transitions pending |
| [US013](../../collaborative-planning/us-013-invite-trip-members/spec.md) | Invite Travelers to my Trip | US013-AC01–US013-AC04 | 4 | Not Run |
| [US014](../../collaborative-planning/us-014-manage-member-permissions/spec.md) | Enforce member permissions | US014-AC01–US014-AC05 | 5 | Not Run |
| [US015](../../budget-expense-management/us-015-record-shared-expenses/spec.md) | Record budget and shared expenses | US015-AC01–US015-AC04 | 4 | Not Run |
| [US016](../../budget-expense-management/us-016-view-shares-balances/spec.md) | See accurate shares and balances | US016-AC01–US016-AC05 | 5 | Not Run |
| [US017](../../review-rating/us-017-submit-review/spec.md) | Submit a review | US017-AC01–US017-AC10 | 10 | Not Run |
| [US018](../../review-rating/us-018-view-place-ratings/spec.md) | View place reviews and ratings | US018-AC01–US018-AC05 | 5 | Not Run |
| [US019](../../discovery-and-external-contact/us-019-natural-language-discovery/spec.md) | Search using natural language | US019-AC01–US019-AC06 | 6 | Not Run |
| [US020](../../discovery-and-external-contact/us-020-contact-establishment/spec.md) | Contact a hotel or restaurant externally | US020-AC01–US020-AC04 | 4 | Partial; AC01/AC02/AC04 Local Pass; AC03 device handler unverified |
| [US021](../../review-summarization/us-021-summarize-highlight-reviews/spec.md) | Summarize reviews and highlight important positive and negative details | US021-AC01–US021-AC14 | 14 | Not Run |

There are 116 active scenarios across 17 active stories. Withdrawn US008/US010–US012 and old booking-gated review cases are excluded from release acceptance.

## Reproducible Fixtures and Oracles

- Accounts: unused and normalized-duplicate email, invalid registration fields, valid/invalid credentials and signed-out sessions; inspect stored account count/role/hash and session access, never log plaintext passwords.
- Trips: Owner, Editor, Viewer, inactive member and nonmember; two independent private Trips; one-day and multiday date ranges. Compare persisted records before and after denied, conflicting and cancelled writes.
- Activities: 09:00–10:00 baseline; overlapping 09:30–10:30 and containing 08:30–10:30; adjacent 10:00–11:00; equal/inverted times; foreign days and stale versions. Assert exact selected-ID sets and absence of unconfirmed writes.
- Discovery/contact: known and unknown ingredients/cross-contact, known allergen conflict, unavailable records, no matches, invalid model IDs, unsafe/missing URLs and LLM outage. Inspect returned IDs, visible uncertainty, external navigation and unchanged planning state.
- Collaboration/expenses: matching and wrong-email invites, consumed/revoked tokens, sole Owner, inactive historical participants; assert exact integer-VND allocations, reconciled balances and unchanged history.
- Reviews: owned/foreign/wrong-record/incomplete uploads; omitted/empty attachment lists, no matching Activity, skip reviewing, corrupt/unsupported/oversized optional files; concurrent same-key submissions; public/nonpublic/removed reviews. Assert rejection has no partial review, raw proof is private, and ratings 4 and 5 produce mean 4.5/count 2.
- Summaries: eligible source reviews without attachments or itinerary Activities; mixed-sentiment fixtures including food praise plus rat allegation and a negative hotel review with exceptional accessibility; compare each claim/excerpt to source IDs, preserve qualifying context, reject injection/unsupported output, disclose coverage and invalidate changed evidence.

## Execution and Decision Gates

Use an identified build and seeded fixtures, recording scenario ID, environment, date, input, expected/actual output, persisted-state comparison, status and evidence/defect. Exercise authorization directly through APIs as well as UI controls. Use a real transactional datastore for concurrency claims. A documentation validator does not execute these scenarios.

Unresolved publication/moderation and upload limits, invitation expiry, retention, summary ranking and source policies remain explicit in [open points](../business/open-points.md). Scenarios parameterized by those policies require a recorded policy/configuration before their application execution can be marked passed. Proposed defaults are not team approvals. See the [test plan](test-plan.md).
