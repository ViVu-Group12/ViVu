# ViVu PostgreSQL Database Entity-Relationship Diagram (ERD)

This document defines the complete PostgreSQL database schema managed through Drizzle ORM ([`apps/api/src/db/schema.ts`](../apps/api/src/db/schema.ts) and [`apps/api/src/db/relations.ts`](../apps/api/src/db/relations.ts)) across migrations `0000` through `0003`.

The `public` schema contains **14 active tables** grouped into three domains:
1. **Identity, Sessions & Email/OAuth Verification** (`users`, `sessions`, `google_identities`, `google_auth_flows`, `auth_rate_limits`, `signup_states`, `signup_dispatches`, `signup_proofs`)
2. **Trips & Daily Activity Scheduling** (`trips`, `trip_members`, `trip_days`, `activities`)
3. **Place Reviews, Ratings & Private Evidence Attachments** (`reviews`, `review_attachments`)

---

## 1. Complete Database ERD

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "authenticates via"
    USERS ||--o| GOOGLE_IDENTITIES : "links OAuth subject"
    USERS ||--o{ TRIPS : "owns"
    USERS ||--o{ TRIP_MEMBERS : "participates in"
    USERS ||--o{ REVIEWS : "authors"
    USERS ||--o{ REVIEW_ATTACHMENTS : "uploads"

    SIGNUP_STATES ||--o{ SIGNUP_DISPATCHES : "logs challenge sends"
    SIGNUP_STATES ||--o{ SIGNUP_PROOFS : "issues verification tokens"

    TRIPS ||--o{ TRIP_MEMBERS : "grants membership"
    TRIPS ||--o{ TRIP_DAYS : "spans dates"
    TRIP_DAYS ||--o{ ACTIVITIES : "schedules"

    REVIEWS ||--o{ REVIEW_ATTACHMENTS : "links private evidence"

    USERS {
        uuid id PK
        text email UK "Normalized lowercase, <= 254 chars"
        text display_name "3..30 trimmed chars, default Traveler"
        text password_hash "Required when auth_method = password"
        timestamptz email_verified_at "Nullable verification timestamp"
        text auth_method "password | google | legacy"
        text role "TRAVELER | ADMIN"
    }

    SESSIONS {
        uuid id PK
        uuid user_id FK "References users.id ON DELETE CASCADE"
        text token_hash UK "SHA-256 session token digest"
        timestamptz created_at
        timestamptz expires_at
        timestamptz revoked_at "Nullable revocation timestamp"
    }

    GOOGLE_IDENTITIES {
        text subject PK "1..255 chars Google OIDC sub"
        uuid user_id UK "FK -> users.id ON DELETE CASCADE"
    }

    GOOGLE_AUTH_FLOWS {
        text state_hash PK "Standalone OAuth PKCE state digest"
        text binding_hash
        text verifier_encrypted
        text nonce
        boolean remember_me
        timestamptz expires_at
        timestamptz consumed_at
    }

    AUTH_RATE_LIMITS {
        text key_hash PK "Standalone rate-limit bucket digest"
        bigint window_start
        integer hits "hits > 0"
    }

    SIGNUP_STATES {
        text email PK "Normalized lowercase, <= 254 chars"
        integer version "Default 0"
        uuid challenge_id
        text code_hash
        timestamptz expires_at
        integer attempts "0..5"
        text delivery_status "unused | pending | sent | failed | consumed"
        timestamptz reserved_at
    }

    SIGNUP_DISPATCHES {
        uuid challenge_id PK
        text email FK "References signup_states.email"
        timestamptz reserved_at
    }

    SIGNUP_PROOFS {
        text token_hash PK "64-char hex SHA-256 digest"
        text email FK "References signup_states.email"
        timestamptz created_at
        timestamptz expires_at
        timestamptz consumed_at
    }

    TRIPS {
        uuid id PK
        uuid owner_id FK "References users.id"
        text title "Non-empty trimmed string"
        text destination "Non-empty trimmed string"
        date start_date "start_date <= end_date"
        date end_date
        text timezone "Valid IANA timezone"
        integer version "Optimistic lock >= 0"
        timestamptz created_at
        timestamptz updated_at
    }

    TRIP_MEMBERS {
        uuid id PK
        uuid trip_id FK "References trips.id ON DELETE CASCADE"
        uuid user_id FK "References users.id"
        text role "OWNER | EDITOR | VIEWER"
        boolean active "Default true"
    }

    TRIP_DAYS {
        uuid id PK
        uuid trip_id FK "References trips.id ON DELETE CASCADE"
        date date "Unique per trip_id"
        integer itinerary_version "Optimistic lock >= 0"
    }

    ACTIVITIES {
        uuid id PK
        uuid trip_day_id FK "References trip_days.id ON DELETE CASCADE"
        text title "Non-empty trimmed string"
        timestamptz start_at "start_at < end_at"
        timestamptz end_at
        text note "Nullable activity note"
        integer position "Ordering index >= 0"
        integer version "Optimistic lock >= 0"
    }

    REVIEWS {
        uuid id PK
        text discovery_record_id "1..1024 trimmed chars destination slug/id"
        uuid author_user_id FK "References users.id ON DELETE CASCADE"
        integer rating "1..5"
        text content "Non-empty trimmed review body"
        timestamptz submitted_at
        text publication_state "PUBLISHED | SUBMITTED | HIDDEN | REJECTED | REMOVED"
        integer evidence_version "Summary invalidation counter >= 0"
        text submission_key "Idempotency key per author"
        text payload_hash "SHA-256 canonical submission hash"
    }

    REVIEW_ATTACHMENTS {
        uuid id PK
        uuid review_id FK "Nullable FK -> reviews.id ON DELETE CASCADE"
        uuid owner_user_id FK "References users.id ON DELETE CASCADE"
        text discovery_record_id "Bound destination record id"
        text kind "RECEIPT | PHOTO"
        text private_storage_reference "Private opaque filename ev_<uuid>.<ext>"
        text detected_format "image/jpeg | image/png | image/webp | application/pdf"
        bigint size_bytes "0 <= size_bytes <= 5 MiB at API"
        text upload_status "UPLOADING | COMPLETED | FAILED"
        boolean is_public "DEFAULT false; true only for author-consented PHOTO images"
        timestamptz created_at
    }
```

---

## 2. Foreign Keys, Uniqueness & Integrity Constraints

| Table | Key Constraints & Indexes | Integrity Purpose |
|---|---|---|
| `users` | `users_email_key` (`UNIQUE (email)`), `users_email_normalized`, `users_display_name_length` (`3..30`), `users_credential_kind`, `users_role_check` (`TRAVELER`, `ADMIN`) | Enforces normalized email identity, valid credential pairings, and system roles |
| `sessions` | `sessions_user_id_fkey` (`ON DELETE CASCADE`), `sessions_token_hash_key` (`UNIQUE`), `sessions_user_idx`, `sessions_expiry_idx` | Stores hashed session tokens and supports instant revocation/expiry lookups |
| `google_identities` | `PRIMARY KEY (subject)`, `google_identities_user_id_key` (`UNIQUE (user_id)`), `ON DELETE CASCADE` | Guarantees a strict 1:1 mapping between a Google subject and a ViVu user |
| `google_auth_flows` | `PRIMARY KEY (state_hash)`, `google_flows_expiry_idx` | Tracks short-lived PKCE OAuth state and encrypted code verifiers |
| `auth_rate_limits` | `PRIMARY KEY (key_hash)`, `auth_rate_limits_hits_check` (`hits > 0`), `auth_rate_window_idx` | Persists sliding/fixed window rate-limit counters across API routes |
| `signup_states` | `PRIMARY KEY (email)`, `signup_states_attempts_check` (`0..5`), `signup_states_delivery_status_check` | Tracks email-first verification challenges and attempt limits before user creation |
| `signup_dispatches` | `PRIMARY KEY (challenge_id)`, `signup_dispatches_email_fkey`, `signup_dispatches_email_time` | Records outbound verification code dispatches for cooldown and audit checks |
| `signup_proofs` | `PRIMARY KEY (token_hash)`, `signup_proofs_email_fkey`, `signup_proofs_token_hash_check` | Stores single-use SHA-256 signup verification proofs (10-minute TTL) |
| `trips` | `trips_owner_id_fkey`, `trips_check` (`start_date <= end_date`), `trips_version_check` (`version >= 0`) | Owns core trip metadata and optimistic concurrency version |
| `trip_members` | `trip_members_trip_id_user_id_key` (`UNIQUE`), partial unique index `one_active_trip_owner` (`WHERE role = 'OWNER' AND active = true`) | Enforces at most one active Owner per Trip and unique user membership rows |
| `trip_days` | `trip_days_trip_id_date_key` (`UNIQUE (trip_id, date)`), `ON DELETE CASCADE`, `itinerary_version >= 0` | Materializes inclusive calendar days for a Trip and tracks per-day schedule versions |
| `activities` | `activities_trip_day_id_fkey` (`ON DELETE CASCADE`), `activities_check` (`start_at < end_at`), `position >= 0`, `version >= 0` | Stores scheduled daily activities with conflict/version locking |
| `reviews` | `reviews_author_user_id_fkey` (`ON DELETE CASCADE`), partial unique index `reviews_author_submission_key_idx` (`(author_user_id, submission_key) WHERE submission_key IS NOT NULL`), `rating BETWEEN 1 AND 5`, `evidence_version >= 0` | Stores place reviews with author-scoped idempotency, publication state (`PUBLISHED`, `HIDDEN`, `REMOVED`, etc.), and AI summary invalidation versioning |
| `review_attachments` | `review_attachments_review_id_fkey` (`ON DELETE CASCADE`), `review_attachments_owner_user_id_fkey` (`ON DELETE CASCADE`), `UNIQUE (review_id, id)`, `upload_status IN ('UPLOADING', 'COMPLETED', 'FAILED')` | Tracks private optional `RECEIPT` / `PHOTO` evidence bound to an owner and `discovery_record_id` prior to atomic linking on review submission |

---

## 3. Drizzle Migration Lineage

| Order | Migration Tag | Tables Created / Altered |
|---|---|---|
| `0` | [`0000_broken_ironclad.sql`](../apps/api/drizzle/0000_broken_ironclad.sql) | Baseline core tables: `users`, `sessions`, `trips`, `trip_members`, `trip_days`, `activities` |
| `1` | [`0001_accounts.sql`](../apps/api/drizzle/0001_accounts.sql) | Account auth upgrade on `users`/`sessions` plus `google_identities`, `google_auth_flows`, `auth_rate_limits`, `signup_states`, `signup_dispatches`, `signup_proofs` |
| `2` | [`0002_daily_activity_scheduling.sql`](../apps/api/drizzle/0002_daily_activity_scheduling.sql) | Adds `activities.note`, `activities.version`, and scheduling constraints/indexes |
| `3` | [`0003_discovery_catalog.sql`](../apps/api/drizzle/0003_discovery_catalog.sql) | Adds `discovery_records` for the source-backed Goong Explore catalog |
| `4` | [`0004_content_moderation.sql`](../apps/api/drizzle/0004_content_moderation.sql) | Adds `decision_audit` and `review_set_versions` for Admin moderation (US027) |
| `5` | [`0005_trip_invitations.sql`](../apps/api/drizzle/0005_trip_invitations.sql) | Adds `trip_invitations` for Trip collaboration invites (US013–US014) |
| `6` | [`0006_budget_expenses.sql`](../apps/api/drizzle/0006_budget_expenses.sql) | Adds `expenses` and `expense_shares` plus `trips` budget column (US015–US016) |
| `7` | [`0007_reviews_and_attachments.sql`](../apps/api/drizzle/0007_reviews_and_attachments.sql) | Adds `reviews` and `review_attachments` (including `is_public DEFAULT false`) with ownership FKs, check constraints, and partial unique idempotency index |

---

## 4. Concurrency, Privacy & Moderation Invariants

- **Private Evidence Boundary (`US017-AC08`, `US018-AC04`, `BR40`)**:
  - `review_attachments` accepts verified, decodable `PHOTO` (`image/jpeg`, `image/png`, `image/webp`) and `RECEIPT` (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) uploads up to 5 MiB.
  - Binary files live in private storage (`ev_<uuid>.<ext>` outside `apps/web/dist`), never appear in AI summary inputs, and never grant a verification badge.
  - `RECEIPT` / `application/pdf` attachments always remain private (`is_public = false`) and are rejected if passed in `publicEvidenceIds`. Only `PHOTO` images may be opted in as public and served via `GET /api/discovery/:recordId/reviews/:reviewId/attachments/:attachmentId` while the parent review is `PUBLISHED`.
  - Private evidence downloads (`GET /api/discovery/:recordId/review-evidence/:evidenceId`) are restricted strictly to `owner_user_id`; Admin moderation does not grant implicit private attachment access (OP20).
- **Concurrent Idempotent Retries With Attachments (`US017-AC06`)**:
  - Review submissions acquire a per-transaction advisory lock `pg_advisory_xact_lock(hashtext(author_user_id), hashtext(submission_key))` before querying `reviews` or locking `review_attachments FOR UPDATE`. Concurrent retries with the same `Idempotency-Key` and `evidenceIds` return the original `reviewId`, while changed payloads with a reused key return `409 IDEMPOTENCY_CONFLICT`.
- **Separate Publication Policy & WBS 3.9 Moderation (`US018-AC03`, `US018-AC05`)**:
  - Submission (`submissionStatus: 'SUBMITTED'`) is evaluated separately from `reviews.publication_state`. Public review lists, counts, and rating averages include only `publication_state = 'PUBLISHED'`.
  - Version-checked `HIDE` / `RESTORE` transitions and review removals increment `reviews.evidence_version`; AI summary readers consume a single `REPEATABLE READ` transaction snapshot of `{ id, rating, content, submittedAt }` paired with the aggregate `evidence_version`.
