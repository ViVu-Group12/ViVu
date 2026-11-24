# Current Conceptual ERD (revised)

Proposed mapping, not an executed schema. Matching DDL: [schema.sql](schema.sql).
Data-source authorization, retention, publication policy and evidence-review roles
remain open. 
This version does not support any money transactions or payment processing related; it only provides expense recording, sharing, and balance tracking among trip members.
Provider, Slot and Booking do not appear here.

```mermaid
erDiagram
  USER {
    uuid id PK
    text email UK
    text credential_hash
    enum role "TRAVELER|ADMIN"
  }
  SESSION {
    uuid id PK
    uuid user_id FK
    text token_hash UK
    timestamptz expires_at
    timestamptz revoked_at
  }
  TRIP {
    uuid id PK
    uuid owner_id FK
    text title
    text destination
    text timezone
    date start_date
    date end_date
    int version
    timestamptz created_at
    timestamptz updated_at
  }
  TRIP_MEMBER {
    uuid id PK
    uuid trip_id FK
    uuid user_id FK
    enum role "OWNER|EDITOR|VIEWER"
    bool active
  }
  TRIP_DAY {
    uuid id PK
    uuid trip_id FK
    date date
    int itinerary_version
  }
  ACTIVITY {
    uuid id PK
    uuid trip_day_id FK
    text title
    text loc_name
    text location
    timestamptz start_at
    timestamptz end_at
    int position
    int version
  }
  INVITATION {
    uuid id PK
    uuid trip_id FK
    text email
    enum role "EDITOR|VIEWER"
    text token_hash UK
    enum status
    timestamptz expires_at
    uuid invited_by_member_id FK
    uuid accepted_by_user_id FK
  }
  EXPENSE {
    uuid id PK
    uuid trip_id FK
    uuid payer_member_id FK
    bigint amount_vnd
  }
  EXPENSE_SHARE {
    uuid expense_id PK
    uuid member_id PK
    bigint share_vnd
  }
  DISCOVERY_RECORD {
    uuid id PK
    text kind
    text name
    text region
    bigint price_min_vnd
    text external_url
    text phone_number
    text provenance
    timestamptz source_updated_at
    enum ingredient_knowledge "unknown|known"
    enum cross_contact_knowledge "unknown|known"
  }
  DISCOVERY_ALLERGEN_FACT {
    uuid discovery_record_id PK
    text allergen PK
    enum fact_type PK
    enum status
  }
  REVIEW {
    uuid id PK
    uuid discovery_record_id FK
    uuid author_user_id FK
    smallint rating
    enum visibility
  }
  REVIEW_EVIDENCE_ASSET {
    uuid id PK
    uuid owner_user_id FK
    uuid discovery_record_id FK
    enum kind "receipt|invoice|photo"
    text storage_key UK
  }
  REVIEW_ATTACHMENT {
    uuid id PK
    uuid review_id FK
    uuid asset_id FK, UK
  }
  REVIEW_EVIDENCE {
    uuid id PK
    uuid discovery_record_id FK
    text source_id
    text source_version
    text body
  }
  REVIEW_SUMMARY {
    uuid id PK
    uuid discovery_record_id FK
    text evidence_version
    enum status "current|stale"
    int reviewed_count
  }
  SUMMARY_CLAIM {
    uuid id PK
    uuid summary_id FK
    text aspect
    text attribution
  }
  CLAIM_EVIDENCE {
    uuid claim_id PK
    uuid evidence_id PK
    text excerpt
  }

  USER ||--o{ SESSION : authenticates
  USER ||--o{ TRIP : owns
  USER ||--o{ TRIP_MEMBER : joins
  USER |o--o{ INVITATION : accepts
  TRIP ||--|{ TRIP_MEMBER : contains
  TRIP ||--|{ TRIP_DAY : contains
  TRIP_DAY ||--o{ ACTIVITY : schedules
  TRIP ||--o{ INVITATION : issues
  TRIP_MEMBER ||--o{ INVITATION : sends
  TRIP ||--o{ EXPENSE : tracks
  TRIP_MEMBER ||--o{ EXPENSE : pays
  EXPENSE ||--|{ EXPENSE_SHARE : allocates
  TRIP_MEMBER ||--o{ EXPENSE_SHARE : owes
  DISCOVERY_RECORD ||--o{ DISCOVERY_ALLERGEN_FACT : declares
  DISCOVERY_RECORD ||--o{ REVIEW : receives
  USER ||--o{ REVIEW : authors
  USER ||--o{ REVIEW_EVIDENCE_ASSET : owns
  DISCOVERY_RECORD ||--o{ REVIEW_EVIDENCE_ASSET : binds
  REVIEW ||--o{ REVIEW_ATTACHMENT : has
  REVIEW_EVIDENCE_ASSET ||--o| REVIEW_ATTACHMENT : attaches
  DISCOVERY_RECORD ||--o{ REVIEW_EVIDENCE : references
  DISCOVERY_RECORD ||--o{ REVIEW_SUMMARY : summarized_by
  REVIEW_SUMMARY ||--|{ SUMMARY_CLAIM : presents
  SUMMARY_CLAIM ||--|{ CLAIM_EVIDENCE : cites
  REVIEW_EVIDENCE ||--o{ CLAIM_EVIDENCE : supports
```

## New changes compare from the baseline

| Change | Reason |
|---|---|
| Added `DISCOVERY_RECORD ||--o{ REVIEW_SUMMARY` | A summary is tied to one record and an evidence version. |
| Added `DISCOVERY_ALLERGEN_FACT` | Gives ingredient/cross-contact knowledge explicit rows. |
| Added `TRIP_MEMBER ||--o{ INVITATION` and `USER |o--o{ INVITATION` | Records who sent and who accepted a single-use invitation. |
| Added `REVIEW_SUMMARY.status` | Supports invalidating stale summaries when evidence or visibility changes. |
| `TRIP_MEMBER.role` is `OWNER\|EDITOR\|VIEWER`; `is_active` renamed `active` | Preserves the Editor and Viewer permissions defined in US014 and matches `apps/api` (`001_trip_crud.sql`). |
| `TRIP`: restored `owner_id`, `destination`, `timezone`, `version`, `created_at`, `updated_at`; added `USER ||--o{ TRIP : owns` | The API uses them for authorization and concurrency control (`for update`). |
| `TRIP_DAY.day_date` renamed `date` | Matches `apps/api`. |
| `ACTIVITY`: `title`, `start_at` / `end_at` as required `timestamptz` (replacing `time`) | Matches `apps/api` and keeps time zone information. |
| `INVITATION`: added `role` (`EDITOR\|VIEWER`), `expires_at`, `invited_by_member_id` | Missing domain fields; an invitation never grants Owner. |
| `DISCOVERY_RECORD`: added `external_url`, `phone_number` | Required by US020 / BR35. |
| `REVIEW ||--o{ REVIEW_ATTACHMENT` (attachments optional) | Receipts, invoices and photos are no longer required to submit a review. |
| Added `loc_name` / `location` on `ACTIVITY` only | A review is tied to a discovery record and does not need an itinerary activity. |
| `USER.role` kept (`TRAVELER` default, uppercase as in `apps/api`) | Traveler/Admin boundary stays in the data model. |

## Rules enforced in `schema.sql` (beyond plain foreign keys)

- One active Owner per trip (partial unique index).
- Payer and share members must belong to the same trip as the expense (composite FKs).
- Shares must sum to the expense amount (deferred trigger); balances are derived, so they total zero.
- Review attachments are optional; when present, the asset must have the same author and record as the review.
- Every summary claim needs at least one evidence row, from the same record, whose excerpt appears in the evidence text.
- Evidence or review visibility changes mark summaries `stale`.
- Private assets are never exposed by the public views.

## Not enforced by the database

Owner/Editor/Viewer permission checks, `trip_days.itinerary_version` updates, exact selected-ID reorder validation, "no implicit time/date edits", invitation email matching the accepting user, and role selection at registration are application rules.
