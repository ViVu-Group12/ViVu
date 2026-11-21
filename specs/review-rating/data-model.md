# Review and Evidence Data Model

Proposed implementation model for FR23–FR24; reviewing is optional and requires no proof, booking or itinerary Activity.

- Review: id, discoveryRecordId, authorUserId derived from session, integer rating 1–5, content, submittedAt, publication state and evidence version. Exact publication transitions remain open.
- ReviewEvidenceAsset: opaque id, ownerUserId, discoveryRecordId, kind RECEIPT or PHOTO, private storage reference, detected format, size and upload completion state. A completed upload is not proof of authenticity.
- ReviewAttachment: reviewId/evidenceAssetId links; zero or more optional links; supplied assets must be owned, completed and record-matching and linked atomically with submission. The pair (reviewId, evidenceAssetId) can be the composite primary key.
- Submission retry key: scoped to authenticated author; same key/payload yields one outcome, changed payload conflicts.

Public queries expose eligible review text/rating and aggregate count/mean only; they do not return raw attachments or private storage links. Author and explicitly authorized evidence reviewers are the only evidence readers. File limits, retention, orphan cleanup, moderation/publication and repeat-visit policy need decisions. Summary inputs use authorized public review text, never private receipts/photos by default. Review removal or visibility changes invalidate aggregates and dependent summaries. No Booking/Slot or verified-purchase relationship exists.
