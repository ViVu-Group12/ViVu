# Review and Evidence Data Model

Proposed implementation model for FR23–FR24; reviewing is optional and requires no proof, booking or itinerary Activity.

- Review: id, discoveryRecordId, authorUserId derived from session, integer rating 1–5, content, submittedAt, publication state and evidence version. Initial publication policy remains open. US027 hide/restore operates on otherwise eligible public reviews, with version checks and immutable Admin reasons.
- ReviewEvidenceAsset: opaque id, ownerUserId, discoveryRecordId, kind RECEIPT or PHOTO, private storage reference, detected format, size, upload completion state and `isPublic` boolean (default `false`; may only be set to `true` for `PHOTO` images when the author opts in via `publicEvidenceIds`). A completed upload is not proof of authenticity.
- ReviewAttachment: reviewId/evidenceAssetId links; zero or more optional links; supplied assets must be owned, completed and record-matching and linked atomically with submission. The pair (reviewId, evidenceAssetId) can be the composite primary key.
- Submission retry key: scoped to authenticated author; same key/payload yields one outcome, changed payload conflicts.

Public queries expose eligible review text/rating, aggregate count/mean, and optionally author-consented public `PHOTO` image references only; they never return raw private files, `RECEIPT`/PDF attachments, or private storage links. Private evidence access is restricted to the owning author (`ownerUserId`) until explicit reviewer-authorization grants (OP20) are defined; Admin moderation does not automatically grant private attachment access. File limits, retention, orphan cleanup, moderation/publication and repeat-visit policy need decisions. Summary inputs use authorized public review text, never private receipts/photos by default. Review removal or visibility changes invalidate aggregates and dependent summaries. No Booking/Slot or verified-purchase relationship exists.

US027 adds visibility VISIBLE/HIDDEN and a positive Review.version. Its transaction advances the target record reviewSetVersion and audit together. Hidden reviews are excluded before aggregate calculation; zero eligible rows returns count 0/averageRating null. Restoration cannot bypass other publication constraints. See [Admin model](../admin-moderation/data-model.md).
