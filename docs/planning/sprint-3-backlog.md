# Discovery/Planning Review and Sprint 3 Backlog

Issue: [#37 — review discovery/planning increment and refine Sprint 3 backlog](https://github.com/VuxLaan156/ViVu/issues/37).
Plan: [formatted Agile workbook](ViVu_12_Agile_Plan.xlsx), WBS 2.7, Sprint 2 Weeks 12-13.
Refinement date: 5 December 2026. Responsible role: Whole team. Estimate: TBD.

## Scope decision

The user confirmed Provider profiles/services and Admin Provider approval/content
moderation on 5 December 2026 and requested this repository/spec-kit update. The
[scope amendment](../../specs/_shared/business/scope-update.md) supersedes the issue's
older no-Provider note. New US022-US027 preserve retired US008/US010-US012. Internal
Booking, availability slots, checkout, payments and reservation tracking stay excluded.

This change refines requirements and delivery planning. It does not implement the
new capabilities, approve team capacity, certify a product demo or close issue #37.
Sprint 1 story points, values and schedule are retained. Sprint 3 remains Weeks 14-15;
points remain TBD until the team estimates the expanded backlog.

## Sprint 2 review evidence

| Increment / dependency | Required review | Actual outcome | Follow-up |
|---|---|---|---|
| [#33](https://github.com/VuxLaan156/ViVu/issues/33), US009/US020 | Manual discovery, known/unknown evidence, safe website/call actions | Not Run in this review; no demo or current acceptance report attached | Attach identified build, fixtures, expected/actual outcomes and demo |
| [#34](https://github.com/VuxLaan156/ViVu/issues/34), US019 | Editable interpreted filters, hard allergy exclusions, ambiguity and model failure | Not Run in this review | Supply API/browser evidence and unresolved source/model/privacy decisions |
| [#35](https://github.com/VuxLaan156/ViVu/issues/35), US007 | Exact-selection preview, dismiss without writes, explicit current-version apply | Not Run in this review | Record selected IDs, pre/post state and unauthorized/stale rejection evidence |
| [#36](https://github.com/VuxLaan156/ViVu/issues/36) | Discovery/planning regression, privacy, injection and manual fallback | Current integrated acceptance evidence not supplied | Link actual defect IDs and severity after execution; do not infer no defects |

No dependency is marked accepted merely because a story or GitHub issue exists.
Use [acceptance coverage](../../specs/_shared/testing/acceptance-criteria.md) for exact
scenario IDs. Defect discovery is pending the above execution; no follow-up issue
numbers or team approvals are invented.

## Refined Sprint 3 backlog

| WBS | Work / stories | Dependencies | Estimate | Planning disposition |
|---|---|---|---|---|
| 3.1 | Cross-feature UX, role matrix, ERD and API contracts | Sprint 1 schema/auth and Sprint 2 discovery design | TBD | Draft design; resolve OP18-OP20 before affected implementation |
| 3.2 | Invitations and permissions, US013-US014 | 3.1, existing Trip/auth | TBD | Retained |
| 3.3 | Budgets, equal VND shares and balances, US015-US016 | 3.2 | TBD | Retained; Owner-only financial writes |
| 3.4 | Optional reviews/private uploads and public ratings, US017-US018 | 3.1, Sprint 2 catalog | TBD | Retained; integrate moderation after 3.9 |
| 3.5 | Evidence-linked summaries, US021 | 3.4, Sprint 2 catalog | TBD | Retained; integrate version invalidation after 3.9 |
| 3.6 | Owned Provider profile and status, US022/US024 | 3.1, existing auth | TBD | Added; owner access works before approval |
| 3.7 | Owned service listings with addresses, restaurant menus, VND prices and optional photos, US023/US024 | 3.6, Sprint 2 catalog | TBD | Added; unapproved changes stay private |
| 3.8 | Admin Provider/service decisions, US025/US026 | 3.6-3.7 | TBD | Added; atomic role/state/audit changes |
| 3.9 | Admin listing/review moderation, US026/US027 | 3.4-3.5, 3.8 | TBD | Added; ratings/summaries reflect current eligibility |
| 3.10 | Traveler/Provider/Admin regression and security acceptance | 3.2-3.9 | TBD | Required; no Critical/High unresolved defects at release |
| 3.11 | Staging demo, startup/migration guide and release review | 3.2-3.10 | TBD | Planned; no deployment claim |
| 3.12 | Collect source-traced catalog data for tourist attractions, eateries and hotels | Sprint 2 catalog schema and documented source policy | TBD | Record names, addresses, applicable price lists or priced menus, and permitted images. Record source/date and mark missing data explicitly. |

Cross-feature regression adds US009-AC04-AC06, US018-AC06-AC08 and
US021-AC15-AC17. Each of US022-US027 has six independently verifiable scenarios.
New task checkboxes remain unchecked until actual application evidence exists.

## Capacity and decision gates

| Decision | Responsible role | Recorded outcome |
|---|---|---|
| Provider/Admin product scope | User | Confirmed 5 December 2026 in this chat |
| Story points, available capacity and any de-scoping | Whole team / Scrum Master, OP17 | Pending; no velocity, capacity or delivery guarantee assumed |
| Required profile fields/service kinds and approval validation | PO/BA, OP18 | Draft model and contract proposed; team confirmation pending |
| Moderation reasons/appeals and initial review publication | PO/BA, OP19 | Admin hide/restore confirmed; detailed policy and publication gate pending |
| Admin provisioning, audit retention and private-evidence grants | Tech Lead / PO, OP20 | Pending; Admin moderation alone grants no proof access |
| Discovery sources/freshness, query retention, allergy vocabulary, model cost/latency | Existing decision roles, OP09/OP10/OP13/OP15 | Still open; new scope does not silently resolve them |

Actual individuals and approval dates must be recorded by the team. Roles above
identify who should decide; they do not claim those people have accepted work.
Resolve and record capacity before committing the Sprint 3 backlog; if it does not
fit, explicitly re-scope or replan with the team rather than changing dates silently.

## Verification and release evidence

Run documentation structure/link/contract checks, the validator regression suite,
and the repository `npm run verify`. Validate the saved workbook's values,
acceptance IDs, preserved Sprint 1 plan, readable wrapped rows, header freezes,
status controls and absence of Excel errors. Documentation checks and rendered
previews are separate from product/API/browser acceptance.

For product acceptance, record build, environment, scenario, fixture, expected and
actual result, persisted-state comparison and defect/evidence link. Require two-owner
and non-Admin denial tests, transaction/role/audit rollback, moderation aggregate
reconciliation, cached/in-flight summary invalidation and manual-model fallback.
Keep issue #37 demo/acceptance checkboxes open until those results are attached.

### Local verification results, 5 December 2026

| Check | Actual result |
|---|---|
| Documentation validator | Pass: 149 Markdown files, 10 features/contracts, 23 active stories, 161 acceptance scenarios, 4 retired ID tombstones |
| Validator regression tests | Pass: 4 tests, including Provider scope, excluded booking/payment routes, rejected public role injection and completed-task evidence |
| Initial `npm run verify` | Docs, lint and both workspace typechecks pass; command exits 1 during API integration tests because PostgreSQL at 127.0.0.1:61285 refuses connections |
| Application test suites in the initial run | API: 40 passed, 74 failed across 7 failing/6 passing suites; Web: 4 passed. This does not establish new Provider/Admin acceptance |
| Recheck after local PostgreSQL startup/configuration | `npm run verify` exits 0: docs, lint, both workspace typechecks, all 13 API suites / 114 tests and all 4 Web tests pass. New Provider/Admin application acceptance remains Not Run |
| Saved Agile workbook | Pass: 4 sheets, 13 Sprint 3 stories, 89 exact unique acceptance scenarios, unchanged Sprint 1 values/schedule, versioned WBS, header freezes, status controls, readable rendered ranges and no Excel errors |
| Workbook export checks | Pass: font/title/print style audit, formula check and worksheet XML order/error-cache check |
| Spec Kit export | Archive reopened and its specification tree validated independently with `--specs-only` |

The full command used a process-local `python3` launcher for the bundled Python
because the machine's default `python3` entry is not executable. No repository
toolchain or tracked Docker configuration was changed. The initial PostgreSQL failure was also
observed before this documentation update. Independent review confirmed the new
scope/spec consistency and validator tests; it did not certify application behavior.

Local database recheck: Docker Desktop was started and the existing data volume
reused. Windows reserves ports 55427-55526, preventing main's default 55432 bind.
The existing ignored `.local/docker-compose.local.yml` override publishes 61285;
the ignored root `.env` now consistently uses that port and explicitly selects
both main's Compose file and the local override. All three configured databases
connect successfully and the test account has CREATEDB. PostgreSQL Windows at
5432 and application data were not reset.
