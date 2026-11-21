# Current Conceptual ERD (revised)

Proposed mapping, not an executed schema. Matching DDL: [schema.sql](schema.sql).
Data-source authorization, retention, publication policy and evidence-review roles
remain open. Provider, Slot and Booking do not appear here.

```mermaid
erDiagram
  USER {
    uuid id PK
    text email UK
    text credential_hash
    enum role "traveler|admin"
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
    text title
    date start_date
    date end_date
  }
  TRIP_MEMBER {
    uuid id PK
    uuid trip_id FK
    uuid user_id FK
    enum role "owner|member"
    bool is_active
  }
  TRIP_DAY {
    uuid id PK
    uuid trip_id FK
    date day_date
    int itinerary_version
  }
  ACTIVITY {
    uuid id PK
    uuid trip_day_id FK
    text loc_name
    text location
    time start_time
    time end_time
    int position
    int version
  }
  INVITATION {
    uuid id PK
    uuid trip_id FK
    text email
    text token_hash UK
    enum status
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
    text loc_name
    text location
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
  USER ||--o{ TRIP_MEMBER : joins
  USER |o--o{ INVITATION : accepts
  TRIP ||--|{ TRIP_MEMBER : contains
  TRIP ||--|{ TRIP_DAY : contains
  TRIP_DAY ||--o{ ACTIVITY : schedules
  ACTIVITY }o..o{ REVIEW : "location match (trigger, not FK)"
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
  REVIEW ||--|{ REVIEW_ATTACHMENT : requires
  REVIEW_EVIDENCE_ASSET ||--o| REVIEW_ATTACHMENT : attaches
  DISCOVERY_RECORD ||--o{ REVIEW_EVIDENCE : references
  DISCOVERY_RECORD ||--o{ REVIEW_SUMMARY : summarized_by
  REVIEW_SUMMARY ||--|{ SUMMARY_CLAIM : presents
  SUMMARY_CLAIM ||--|{ CLAIM_EVIDENCE : cites
  REVIEW_EVIDENCE ||--o{ CLAIM_EVIDENCE : supports
```

## Changes from the baseline

| Change | Reason |
|---|---|
| Added `DISCOVERY_RECORD ||--o{ REVIEW_SUMMARY` | Baseline text says a summary is tied to one record and an evidence version, but the diagram had no link. |
| Added `DISCOVERY_ALLERGEN_FACT` | Gives ingredient/cross-contact knowledge explicit rows; no row is not proof of safety. |
| Added `TRIP_MEMBER ||--o{ INVITATION` and `USER |o--o{ INVITATION` | Records who sent and who accepted a single-use invitation. |
| Added `REVIEW_SUMMARY.status` | Supports invalidating stale summaries when evidence or visibility changes. |
| Added attributes and keys | Baseline was relationships only. |
| Added `loc_name` / `location` on `ACTIVITY` and `REVIEW` | A review that names a place must match an existing activity (dotted line: enforced by trigger, not a foreign key). |
| `USER.role` kept (`traveler` default) | Traveler/Admin boundary stays in the data model. |

## Rules enforced in `schema.sql` (beyond plain foreign keys)

- One active Owner per trip (partial unique index).
- Payer and share members must belong to the same trip as the expense (composite FKs).
- Shares must sum to the expense amount (deferred trigger); balances are derived, so they total zero.
- A review needs at least one attachment, and the asset must have the same author and record as the review.
- Every summary claim needs at least one evidence row, from the same record, whose excerpt appears in the evidence text.
- Evidence or review visibility changes mark summaries `stale`.
- Private assets are never exposed by the public views.
- A review's `loc_name` and `location` must both be set or both empty, and when set must match an activity (case/space-insensitive).

## Not enforced by the database

Exact selected-ID reorder validation, "no implicit time/date edits", invitation email matching the accepting user, and role selection at registration are application rules.
