# Review and Evidence Data Model

Proposed implementation model for FR23–FR24; product requirement: a review needs at least one receipt/invoice or visit photo.

- Review: id, discoveryRecordId, authorUserId derived from session, integer rating 1–5, content, submittedAt, publication state and evidence version. Exact publication transitions remain open.
- ReviewEvidenceAsset: opaque id, ownerUserId, discoveryRecordId, kind RECEIPT or PHOTO, private storage reference, detected format, size and upload completion state. A completed upload is not proof of authenticity.
- ReviewAttachment: reviewId/evidenceAssetId links; submission must atomically bind at least one owned, completed, record-matching asset.
- Submission retry key: scoped to authenticated author; same key/payload yields one outcome, changed payload conflicts.

Public queries expose eligible review text/rating and aggregate count/mean only; they do not return raw attachments or private storage links. Author and explicitly authorized evidence reviewers are the only evidence readers. File limits, retention, orphan cleanup, moderation/publication and repeat-visit policy need decisions. Summary inputs use authorized public review text, never private receipts/photos by default. Review removal or visibility changes invalidate aggregates and dependent summaries. No Booking/Slot or verified-purchase relationship exists.
