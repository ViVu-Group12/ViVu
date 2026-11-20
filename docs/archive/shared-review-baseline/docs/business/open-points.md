## AI review summary scope

Review summarization and prominent consequential reports are requested behavior in [US021](../../specs/review-summarization/us-021-summarize-highlight-reviews/spec.md). Source authorization, ingestion, moderation/disputes, ranking thresholds, language support and delivery estimates remain open. This does not resolve review submission eligibility.

## Superseding decision

The [scope amendment](scope-update.md) resolves OP03-OP05 by removing Provider and internal booking. OP08 needs redesign; OP13 now includes natural-language discovery as well as bounded ordering. Data-source ownership and evidence freshness remain open.

> Scope precedence: [Current product scope](scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Open Points
These are proposals requiring decisions. No approval date or decision-maker is invented.
| ID | Question | Proposed MVP answer | Decision owner |
|---|---|---|---|
| OP01 | Which technology stack? | React/TypeScript, NestJS and PostgreSQL | Tech Lead and team |
| OP02 | Single or multiple system roles? | One role per account | PO/BA |
| OP03 | Booking approval? | Confirm immediately after simulated checkout | PO/BA |
| OP04 | Cancellation and completion policy? | Cancel before start; Provider completes from end | PO/BA |
| OP05 | Provider onboarding approval? | Direct registration for demonstration | PO |
| OP06 | How are invitations delivered? | Copyable email-bound link, seven-day expiry | PO/BA |
| OP07 | Expense permissions and currency? | Owner writes; integer VND; equal selected-member split | PO/BA |
| OP08 | Can reviews be edited or deleted? | Create/read only; one review per Booking | PO/BA |
| OP09 | Separate destination management? | Filter Services by destination; no destination CMS | PO |
| OP10 | Retention and backup period? | No automatic historical deletion; backup before releases | Team/DevOps |
| OP11 | Include dashboards? | Decide after Sprint 2 review; defer if necessary | PO and team |
| OP12 | Who holds each team role? | Assign at preparation; names not yet allocated | Whole team |
When a decision is approved, record the actual date, approver, rationale and affected BR/FR/test IDs. A proposed answer is a working design assumption, not a completed approval.

## OP13 Bounded LLM assistance

Scope decision supplied by the user on 20 November 2026: exclude autonomous whole-trip planning. Users select places/activities; LLM assistance is restricted to ordering and route hints for that selection, with explicit acceptance.

Still to decide: model vendor, routing data source, performance/cost limits, scheduling and story points. Do not treat route hints as verified distances or guaranteed optimization. Review summarization and other AI recommendations are separate scope decisions and are not authorized by this change.
