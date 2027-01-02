# Tasks for US009 Source-backed Manual Discovery

Acceptance evidence: [Local US009 results](../acceptance-evidence.md)

Status: Partial against the approved scope. T006/T007 have local baseline coverage; full approved Provider eligibility/precedence and shared US019 transitions remain pending. T008 remains incomplete. T011–T017 for issue #118 are implemented and have [local verification evidence](../acceptance-evidence.md). The story checklist remains open until every US009 scenario has a passing outcome, as required by the documentation validator.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [ ] T006 [US009] Implement server behavior and resource authorization for FR09.
- [ ] T007 [US009] Implement source-backed manual search/detail UI with provenance, explicit unknown values and empty/error states.
- [ ] T008 [US009] Verify all US009-AC scenarios and record build, actual result and evidence.

## Verification and Handover

Run every US009-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

- [ ] T009 [US009] Implement and verify US009-AC04 through US009-AC06 with Admin approval/moderation fixtures, current eligibility/version checks and recorded actual outcomes.
- [ ] T010 [US009] Implement and verify confirmed Goong-place links, approved field precedence and fallback under US009-AC07 and US009-AC08.

## Unified Explore search (issue #118)

- [ ] T011 [US009] Implement normalized search over effective public names, addresses, regions, place types and eligible menu items, with consistent totals and pages (US009-AC10).
- [ ] T012 [US009] Implement bounded, authenticated server resolution of confirmed Goong place IDs across all eligible catalog pages, with filter and nondisclosure outcomes (US009-AC12, US009-AC13).
- [ ] T013 [US009] Replace Map search and the local language toggle with one globally translated Explore search field that retains its state (US009-AC09).
- [ ] T014 [US009] Combine independently paginated catalog results with resolved Goong suggestions, including later-page copies, partial failures and superseded responses (US009-AC11 through US009-AC14).
- [ ] T015 [US009] Implement the shared Detail view with catalog reviews by UUID and explicit unknown states for Goong-only places (US009-AC15, US009-AC16).
- [ ] T016 [US009] Synchronize cards, pins and Detail, and open an unsaved Activity draft for catalog and Goong places (US009-AC17).
- [ ] T017 [US009] Run the issue #118 verification in [plan.md](plan.md) and record the build, environment and actual outcome of US009-AC09 through US009-AC17.

- [ ] T022 [US009] Verify compact card and keyboard map selection, separate Detail and draft actions, and responsive control sizes (US009-AC17).
- [ ] T021 [US009] Verify curated menu search, confirmed Goong IDs and local photos from issue #119 against the seeded UUIDs (US009-AC10, US009-AC12, US009-AC15).

Issue #100 evidence remains pending outside these tasks. Do not mark them complete through issue #118 fixtures. Recheck reviews, language and Trip behavior after issues #92, #121 and #126 merge.

## Self-collected restaurant photos (issue #119)

Local image checks passed in the [acceptance evidence](../acceptance-evidence.md). Story checkboxes remain open pending the full US009 acceptance suite.

- [ ] T018 [US009] Recover and compress all 20 restaurant photos and retain source attribution in the cleaned dataset (US009-AC18).
- [ ] T019 [US009] Verify local catalog photo paths, record eligibility and Explore rendering (US009-AC18).

- [ ] T020 [US009] Check the 17 location-backed records, exclude three unresolved locations and verify the seed is idempotent (US009-AC18).
