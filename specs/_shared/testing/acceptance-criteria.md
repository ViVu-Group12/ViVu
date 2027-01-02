# Product Acceptance Coverage

Issue: [#1 — update traveler stories and testable acceptance criteria](https://github.com/VuxLaan156/ViVu/issues/1).
The linked spec.md files own the exact Given/When/Then scenarios; this is the execution index, not a second requirements source. US001-US002 local results are recorded in the [account evidence](../../user-management/acceptance-evidence.md). US005-US006 final local review results and US007 mocked-provider API/UI results are recorded in the [scheduling evidence](../../trip-itinerary-management/acceptance-evidence.md). US028 route verification results are recorded in the [route evidence](../../trip-itinerary-management/route-acceptance-evidence.md). US009, US019, and US020 partial local results are recorded in the [service-discovery evidence](../../service-discovery/acceptance-evidence.md) and [discovery/contact evidence](../../discovery-and-external-contact/acceptance-evidence.md). US013-US014 local PostgreSQL 16 API/UI results are recorded in the [collaborative-planning evidence](../../collaborative-planning/acceptance-evidence.md). US015-US016 local PostgreSQL 18 API/UI/E2E results are recorded in the [budget-expense evidence](../../budget-expense-management/acceptance-evidence.md). US018 local and CI results are recorded in the [review evidence](../../review-rating/acceptance-evidence.md). Other application acceptance remains Not Run in this index.

## Scenario Inventory

| Story | Capability | Scenarios | Count | Execution |
|---|---|---|---|---|
| [US001](../../user-management/us-001-register-account/spec.md) | Register an account | US001-AC01–US001-AC10 | 10 | Local Pass; live Gmail Pending |
| [US002](../../user-management/us-002-manage-session/spec.md) | Sign in and manage my session | US002-AC01–US002-AC11 | 11 | Local Pass; live Google Pending |
| [US003](../../trip-itinerary-management/us-003-create-trip/spec.md) | Create and view a private Trip | US003-AC01–US003-AC07 | 7 | Not Run |
| [US004](../../trip-itinerary-management/us-004-update-delete-trip/spec.md) | Update or delete my Trip safely | US004-AC01–US004-AC08 | 8 | Partial; US004-AC08 verified (see [US004 tasks](../../trip-itinerary-management/us-004-update-delete-trip/tasks.md)); AC01–AC07 formal acceptance evidence pending |
| [US005](../../trip-itinerary-management/us-005-manage-activities/spec.md) | Manage daily activities | US005-AC01–US005-AC09 | 9 | Local Pass on PostgreSQL 16.16 (AC01–AC08 CI Pass for `c80dd9c`; AC09 CI Pass for `be3c6b7`, follow-up mobile fix verified locally) |
| [US006](../../trip-itinerary-management/us-006-confirm-overlaps/spec.md) | Understand and confirm overlapping activities | US006-AC01–US006-AC07 | 7 | Local Pass on PostgreSQL 16.16; CI Pass for `c80dd9c` |
| [US007](../../trip-itinerary-management/us-007-suggest-selected-activity-order/spec.md) | Review an order for places I selected | US007-AC01–US007-AC07 | 7 | Local/CI Pass (mocked OpenAI provider); live OP13 vendor config Pending |
| [US028](../../trip-itinerary-management/us-028-view-itinerary-routes/spec.md) | View saved itinerary routes and distances | US028-AC01–US028-AC07 | 7 | [Local Pass](../../trip-itinerary-management/route-acceptance-evidence.md) |
| [US009](../../service-discovery/us-009-discover-services/spec.md) | Discover source-backed travel records | US009-AC01–US009-AC08 | 8 | Partial; baseline AC01–AC03 and shared Explore controls Local Pass; Provider AC04–AC08 pending |
| [US013](../../collaborative-planning/us-013-invite-trip-members/spec.md) | Invite Travelers to my Trip | US013-AC01–US013-AC05 | 5 | Local/CI Pass (AC01–AC04 API + Vitest UI; AC05 Vitest UI + Playwright E2E; AC01–AC04 browser E2E pending) |
| [US014](../../collaborative-planning/us-014-manage-member-permissions/spec.md) | Enforce member permissions | US014-AC01–US014-AC05 | 5 | Local Pass on PostgreSQL 16 (AC05 verified via synthetic FK pending US015–US016); browser E2E pending |
| [US015](../../budget-expense-management/us-015-record-shared-expenses/spec.md) | Record budget and shared expenses | US015-AC01–US015-AC08 | 8 | Local pass for #116 on PostgreSQL 18, Vitest and targeted Playwright tests |
| [US016](../../budget-expense-management/us-016-view-shares-balances/spec.md) | See accurate shares and balances | US016-AC01–US016-AC05 | 5 | Local pass for #116 on PostgreSQL 18, Vitest and targeted Playwright tests |
| [US017](../../review-rating/us-017-submit-review/spec.md) | Submit a review | US017-AC01–US017-AC10 | 10 | Not Run |
| [US018](../../review-rating/us-018-view-place-ratings/spec.md) | View place reviews and ratings | US018-AC01–US018-AC09 | 9 | See [review evidence](../../review-rating/acceptance-evidence.md) |
| [US019](../../discovery-and-external-contact/us-019-natural-language-discovery/spec.md) | Search using natural language | US019-AC01–US019-AC15 | 15 | Partial; authenticated API/UI and shared Explore controls Local Pass with mocked providers; live LLM/Places unverified |
| [US020](../../discovery-and-external-contact/us-020-contact-establishment/spec.md) | Contact a hotel or restaurant externally | US020-AC01–US020-AC04 | 4 | Partial; AC01/AC02/AC04 Local Pass; AC03 browser tel: boundary only (device handler unverified) |
| [US021](../../review-summarization/us-021-summarize-highlight-reviews/spec.md) | Summarize reviews and highlight important positive and negative details | US021-AC01–US021-AC17 | 17 | Not Run |
| [US022](../../provider-management/us-022-manage-provider-profile/spec.md) | Manage a Provider profile | US022-AC01–US022-AC06 | 6 | Not Run |
| [US023](../../provider-management/us-023-manage-owned-service-listings/spec.md) | Manage owned service listings | US023-AC01–US023-AC09 | 9 | Not Run |
| [US024](../../provider-management/us-024-submit-listings-view-decisions/spec.md) | Submit listings and view decisions | US024-AC01–US024-AC06 | 6 | Not Run |
| [US025](../../admin-moderation/us-025-approve-provider-profiles/spec.md) | Approve or reject Provider profiles | US025-AC01–US025-AC06 | 6 | Local unit/UI Pass; CI PostgreSQL integration pending (see [admin-moderation evidence](../../admin-moderation/acceptance-evidence.md)) |
| [US026](../../admin-moderation/us-026-approve-moderate-listings/spec.md) | Approve and moderate service listings | US026-AC01–US026-AC06 | 6 | Local unit/UI Pass; CI PostgreSQL integration pending (see [admin-moderation evidence](../../admin-moderation/acceptance-evidence.md)) |
| [US027](../../admin-moderation/us-027-moderate-reviews/spec.md) | Moderate reviews and refresh public feedback | US027-AC01–US027-AC06 | 6 | Not Run |

There are 191 active scenarios across 24 active stories. Withdrawn US008/US010–US012 and old booking-gated review cases are excluded from release acceptance.

## Reproducible Fixtures and Oracles

- Accounts: unused and normalized-duplicate email, invalid registration fields, valid/invalid credentials and signed-out sessions; inspect stored account count/role/hash and session access, never log plaintext passwords.
- Trips: Owner, Editor, Viewer, inactive member and nonmember; two independent private Trips; one-day and multiday date ranges. Compare persisted records before and after denied, conflicting and cancelled writes.
- Activities: 09:00–10:00 baseline; overlapping 09:30–10:30 and containing 08:30–10:30; adjacent 10:00–11:00; equal/inverted times; foreign days and stale versions. Assert exact selected-ID sets and absence of unconfirmed writes.
- Discovery/contact: known and unknown ingredients/cross-contact, known allergen conflict, unavailable records, no matches, invalid model IDs, unsafe/missing URLs and LLM outage. Inspect returned IDs, visible uncertainty, external navigation and unchanged planning state.
- Collaboration/expenses: matching and wrong-email invites, consumed/revoked codes, sole Owner, inactive historical participants; assert exact integer-VND allocations, reconciled balances and unchanged history.
- Reviews: owned/foreign/wrong-record/incomplete uploads; omitted/empty attachment lists, no matching Activity, skip reviewing, corrupt/unsupported/oversized optional files; concurrent same-key submissions; public/nonpublic/removed reviews. Assert rejection has no partial review, raw proof is private, and ratings 4 and 5 produce mean 4.5/count 2.
- Summaries: eligible source reviews without attachments or itinerary Activities; mixed-sentiment fixtures including food praise plus rat allegation and a negative hotel review with exceptional accessibility; compare each claim/excerpt to source IDs, preserve qualifying context, reject injection/unsupported output, disclose coverage and invalidate changed evidence.

## Execution and Decision Gates

Use an identified build and seeded fixtures, recording scenario ID, environment, date, input, expected/actual output, persisted-state comparison, status and evidence/defect. Exercise authorization directly through APIs as well as UI controls. Use a real transactional datastore for concurrency claims. A documentation validator does not execute these scenarios.

Unresolved publication/moderation and upload limits, retention, summary ranking and source policies remain explicit in [open points](../business/open-points.md). Scenarios parameterized by those policies require a recorded policy/configuration before their application execution can be marked passed. Proposed defaults are not team approvals. See the [test plan](test-plan.md).
