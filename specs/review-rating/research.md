# Review and Rating Decisions

## User-confirmed scope

Users can review with supporting evidence such as a receipt/invoice or photo. No internal booking is required. US017 and US018 are active replacements of the old booking-dependent design.

## Proposed technical approach

Private completed uploads bound to an authenticated author and discovery record; atomic review/evidence linking; idempotent submission; public eligibility filtering before aggregation. Attachment presence alone must not be presented as verified authenticity. Public review text and private proof are distinct from source excerpts used by US021.

## Open implementation decisions

Accepted formats, upload size/count, text length, malware/content checks, evidence relevance/authenticity assessment, publication/moderation policy and authorized reviewer roles, redaction, retention/deletion, orphan cleanup and repeat-visit/duplicate policy. Do not invent an Admin approval workflow or AI proof checker. No application tests have run.
