# Open Points and Superseded Decisions

Authority: [current scope](scope-update.md). These are review questions, not fabricated approvals.

| ID | Current disposition |
|---|---|
| OP01 | Stack remains proposed; confirm versions and compatible tooling when implementing. |
| OP02 | Public signup remains Traveler-only. US025 grants Provider after approval. Admin provisioning and role-cache/session revocation handling require technical decisions. |
| OP03–OP05 | Legacy booking approval/cancellation remain removed. New Provider onboarding is scoped by US022-US025, without restoring the former booking workflow. |
| OP06 | Implemented for US013/US014 (#53/#62): email-bound single-use 6-character alphanumeric code (at least one letter and one digit, case-insensitive on entry), 7-day (`168 hours`) expiry, 10 acceptance attempts/account/minute, copy-only delivery (no email sent). |
| OP07 | Expense permissions agreed in [US015](../../budget-expense-management/us-015-record-shared-expenses/spec.md) for [#116](https://github.com/ViVu-Group12/ViVu/issues/116). Equal integer-VND splitting remains unchanged. |
| OP08 | Reviewing and receipt/invoice or photo attachments are optional; no Activity or booking prerequisite. Decide formats, size/count/text limits, relevance/authenticity assessment, reviewer authorization, initial publication and detailed moderation policy, retention/deletion, orphan cleanup and repeat-visit rules. |
| OP09 | Discovery source, curation responsibility, record eligibility and supported kinds require refinement. |
| OP10 | Retention, backup period, search logs/preferences and evidence freshness policy remain open. |
| OP11 | Provider owned-profile/service/status views and Admin approval/moderation queues are in scope. Optional analytics/dashboard metrics remain open. |
| OP12 | Individual team-role allocation remains unrecorded. |
| OP13 | No autonomous Trip generation. LLM ordering, natural-language discovery and review summary are distinct active uses; vendors, routing data, cost/latency and estimates remain open. |
| OP14 | Review-source authorization, collection and summary moderation/disputes/thresholds remain open. |
| OP15 | Supported allergen vocabulary, ambiguity handling and unknown-evidence display require refinement. |
| OP16 | Resolved for issue #1 by the user request to branch, commit, push and merge: follow AGENTS.md naming (`docs/1-traveler-stories-acceptance-criteria`); keep cleanup on a separate `refactor/` branch. |

Preserve actual user scope decisions without pretending all technical choices are
approved. Record a real decision owner/date when closing an implementation question.

## Issue #37 decision register

| ID | Decision needed | Responsible role | State |
|---|---|---|---|
| OP17 | Sprint 3 team capacity, points and any de-scoping after adding US022-US027 | Whole team / Scrum Master | Unrecorded; no estimates or owners' approval fabricated |
| OP18 | Required Provider fields, service categories and submission validation | PO/BA | Draft model/contract proposed; final team decision pending |
| OP19 | Moderation reasons/appeals and initial review publication eligibility | PO/BA | Admin hide/restore confirmed; detailed policy and initial publication unresolved |
| OP20 | Admin provisioning, audit retention and explicit private-evidence reviewer grants | Tech Lead / PO | Unrecorded; moderation role grants no implicit proof access |

Scope decision: user, 5 December 2026, confirmed Provider profile/service management and Admin approval/moderation in this chat. This records the actual scope decision only; it does not close OP17-OP20. [Sprint review/backlog](../../../docs/planning/sprint-3-backlog.md) tracks the missing demo and dependency evidence.
