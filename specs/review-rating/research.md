# Review and Rating Decisions

## User-confirmed scope

Users may choose to review without a receipt/invoice, photo, booking or itinerary Activity. Supporting attachments are optional. US017 and US018 are active replacements of the old booking-dependent design.

## Proposed technical approach

Private completed uploads bound to an authenticated author and discovery record; atomic review/optional-attachment linking; idempotent submission; public eligibility filtering before aggregation. Attachment presence alone must not be presented as verified authenticity. Public review text and private proof are distinct from source excerpts used by US021.

## Open implementation decisions

Accepted formats, upload size/count, text length, malware/content checks, evidence relevance/authenticity assessment, publication/moderation policy and authorized reviewer roles, redaction, retention/deletion, orphan cleanup and repeat-visit/duplicate policy. Admin hide/restore is now explicitly scoped by US027, without implying mandatory review preapproval or an AI proof checker. Initial publication and evidence-reviewer authorization still require decisions. No application tests have run.
