# Current System Architecture

Proposed React/TypeScript client, modular NestJS API and PostgreSQL remain subject
to OP01. Modules are Accounts, Trips/Itinerary, Membership, Expenses, Discovery,
External Contact, Reviews/Evidence Uploads and Review Summarization. Provider Profiles/Service Listings and Admin Approval/Moderation are proposed Sprint 3 modules; there is no reservation module.

## Flow and Trust Boundaries

Manual discovery → filter validation → source-backed retrieval → evidence/unknown display.
Natural-language search adds a read-only LLM interpreter before deterministic filtering.
Known exclusions are enforced outside the model; ambiguity returns clarification.
External contacts validate protocol/phone and invoke the user's chosen external action;
neither a click nor a call writes a reservation.

For ordering, validate selected same-day Activity IDs and current day version;
return an exact-selection preview. Only a separate explicit authorized order write
can update selected positions. The model has no write tools.

For summaries, retrieve authorized distinct reviews, version the evidence, analyze
aspect-level details, validate claims/IDs/excerpts, then display overview, pros/cons
and notable details with dates/coverage. Invalidate summaries on evidence change.
Unknown provenance or source authorization is not repaired by model generation.

## API Authority

Use the contracts listed by active feature entries in [inventory.json](../../inventory.json).
Shared response schemas specify draft shapes; they do not resolve vendor, retention,
curation or moderation policy. Withdrawn/blocked contracts expose no active paths.
Historical contracts are available in Git history and are not implementation input.

## Persistence and Deployment

Use resource policies, parameterized queries, transactional membership/expense/order
changes and consistent Trip/day/member locks. Keep server sessions and secret-free
request IDs. Deploy a single modular API/database with incremental migrations,
repeatable seeds and backups separate from live volumes. No deployment is claimed.


Optional review integration: US017 stores Review → ReviewAttachment → private ReviewEvidenceAsset, linked to the author and discovery record. US018 reads eligible public reviews and aggregates. Reviews are optional and require no proof or matching itinerary Activity; optional attachments do not determine review eligibility or establish authenticity. Private attachments are excluded from public reads and US021 inputs. Publication policy and authorized evidence-review roles remain open; visibility changes invalidate aggregates and summary evidence.

## Provider/Admin boundaries (issue #37)

Provider application and owned listings reuse live sessions/CSRF checks, with server-derived ownership even before approval. Admin queues use a live Admin role check. Parent-before-child locking and current versions protect approval, edits, archiving and moderation. State, Provider grants, immutable decisions and public eligibility/version changes commit together. No implicit Trip membership or receipt-access grant follows from either role.

Discovery applies a shared eligibility predicate before retrieval/counts/pagination and direct detail reads. Review hide/restore updates the review-set version transactionally; ratings use eligible rows and summaries recheck the version at serving time, including in-flight output. Hidden evidence is never served as current while asynchronous regeneration runs. Source-backed manual discovery and original eligible reviews remain available on model failure. These are proposed implementation boundaries, not delivered features.
