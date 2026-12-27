# Current Conceptual ERD

Proposed mapping, not an executed schema. Data-source authorization and retention
remain open. Provider ownership, service approval and decision audit are proposed additions; Slot and Booking relations remain excluded.

```mermaid
erDiagram
  USER ||--o{ SESSION : authenticates
  USER ||--o| PROVIDER_PROFILE : owns
  PROVIDER_PROFILE ||--o{ SERVICE_LISTING : manages
  SERVICE_LISTING |o--o| DISCOVERY_RECORD : publishes
  USER ||--o{ DECISION_AUDIT : decides
  USER ||--o{ TRIP_MEMBER : joins
  TRIP ||--|{ TRIP_MEMBER : contains
  TRIP ||--|{ TRIP_DAY : contains
  TRIP_DAY ||--o{ ACTIVITY : schedules
  TRIP ||--o{ INVITATION : issues
  TRIP ||--o{ EXPENSE : tracks
  TRIP_MEMBER ||--o{ EXPENSE : pays
  EXPENSE ||--|{ EXPENSE_SHARE : allocates
  TRIP_MEMBER ||--o{ EXPENSE_SHARE : owes
  DISCOVERY_RECORD ||--o{ REVIEW : receives
  USER ||--o{ REVIEW : authors
  USER ||--o{ REVIEW_EVIDENCE_ASSET : owns
  DISCOVERY_RECORD ||--o{ REVIEW_EVIDENCE_ASSET : binds
  REVIEW ||--o{ REVIEW_ATTACHMENT : optionally_includes
  REVIEW_EVIDENCE_ASSET ||--o| REVIEW_ATTACHMENT : attaches
  DISCOVERY_RECORD ||--o{ REVIEW_EVIDENCE : references
  REVIEW_SUMMARY ||--o{ SUMMARY_CLAIM : presents
  REVIEW_EVIDENCE ||--o{ CLAIM_EVIDENCE : supports
  SUMMARY_CLAIM ||--|{ CLAIM_EVIDENCE : cites
```

ReviewEvidence represents authorized text/excerpts used in summaries; private
ReviewEvidenceAsset attachments are a separate submission model and are not AI inputs. A summary is tied to one record and an evidence version; cache
storage is a proposal. ClaimEvidence must reference actual supplied IDs/excerpts.
Ingredient and cross-contact knowledge remain explicit states on discovery evidence;
an absent allergen entry is not proof of safety. See [data design](../design/database.md)
and [historical diagrams](https://github.com/VuxLaan156/ViVu/blob/c7406e8/docs/archive/shared-review-baseline/README.md).


Optional review integration: US017 stores Review → ReviewAttachment → private ReviewEvidenceAsset, linked to the author and discovery record. US018 reads eligible public reviews and aggregates. Reviews are optional and require no proof or matching itinerary Activity; optional attachments do not determine review eligibility or establish authenticity. Private attachments are excluded from public reads and US021 inputs. Publication policy and authorized evidence-review roles remain open; visibility changes invalidate aggregates and summary evidence.

Review participation is optional: USER to REVIEW is zero-to-many. Review submission has no Activity/location-match prerequisite. Trip permissions remain Owner/Editor/Viewer.
