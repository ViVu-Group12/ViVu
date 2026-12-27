# ViVu Project Architecture

This document combines the project workflow and implementation folder structure.

## 1. User workflow

```mermaid
flowchart LR
    Traveler[Traveler]

    subgraph Web["React Web Client"]
        Auth[Register / Sign in]
        Discovery[Discover destinations and services]
        Trip[Create and manage Trip]
        Activities[Manage daily activities]
        Members[Invite and manage members]
        Budget[Record expenses and balances]
        Reviews[Submit or view reviews]
    end

    subgraph API["NestJS API"]
        Session[Session and account control]
        Access[Authorization and membership checks]
        TripService[Trip and itinerary operations]
        SearchService[Source-backed discovery]
        BudgetService[Expense allocation]
        ReviewService[Reviews and summaries]
    end

    DB[(PostgreSQL)]
    LLM[LLM interpreter / summarizer]
    External[Maps and external contact actions]

    Traveler --> Auth
    Auth --> Session
    Session --> Access
    Access --> DB

    Traveler --> Discovery
    Discovery --> SearchService
    SearchService --> DB
    SearchService --> LLM
    SearchService --> External
    SearchService -->|Editable filters and evidence| Discovery

    Traveler --> Trip
    Trip --> TripService
    TripService --> Access
    TripService --> DB

    Trip --> Activities
    Activities -->|Validate selected IDs and day version| TripService
    TripService -->|Exact-selection order preview| Activities
    Activities -->|Explicit authorized confirmation| TripService

    Traveler --> Members
    Members --> Access
    Access --> DB

    Traveler --> Budget
    Budget --> BudgetService
    BudgetService --> Access
    BudgetService --> DB

    Traveler --> Reviews
    Reviews --> ReviewService
    ReviewService --> DB
    ReviewService --> LLM
    ReviewService -->|Evidence-linked summary| Reviews

    Traveler -->|Open website or make call| External
```

## 2. Runtime component architecture

```mermaid
flowchart TB
    subgraph Root["Repository Root"]
        README["README.md"]
        Package["package.json / npm workspaces"]
        Compose["docker-compose.yml"]
        AGENTS["AGENTS.md"]
    end

    subgraph Web["apps/web - React Frontend"]
        Main["main.tsx"]
        App["App.tsx"]
        APIClient["api.ts"]
        Accounts["accounts/"]
        TripsUI["trips/"]
        Itinerary["itinerary/"]
        MapUI["map/"]
        I18nUI["i18n/"]
        ReviewsClient["reviews/"]
        ReviewsSection["sprint3/reviews/DiscoveryReviewsSection.tsx"]
        Assets["assets/"]
    end

    subgraph API["apps/api - NestJS Backend"]
        Bootstrap["main.ts"]
        AppModule["app.module.ts"]
        Configure["app.ts"]
        Auth["auth.ts"]
        AccountsAPI["accounts/"]
        TripsAPI["trips/"]
        ActivitiesAPI["activities/"]
        MapsAPI["maps/"]
        ReviewsAPI["reviews/"]
        DatabaseLayer["db/"]
    end

    subgraph Data["Persistence"]
        Postgres[("PostgreSQL")]
        Drizzle["db/schema.ts / db/relations.ts"]
        Migrations["migrations/ and drizzle/"]
        PrivateEvidence[".private-storage/review-evidence"]
    end

    subgraph Specs["specs - Feature Specifications"]
        Shared["_shared/"]
        FeatureSpecs["feature/us-xxx/spec.md"]
        Contracts["contracts/openapi.json"]
        DataModels["data-model.md"]
    end

    subgraph Quality["Verification and Tooling"]
        WebTests["apps/web/test/"]
        APITests["apps/api/test/"]
        BrowserTests["tests/browser/"]
        Tools["tools/"]
        MapsReview["tools/maps-review/"]
    end

    Package --> Web
    Package --> API
    Compose --> Postgres
    Main --> App
    App --> Accounts
    App --> TripsUI
    TripsUI --> Itinerary
    TripsUI --> MapUI
    TripsUI --> ReviewsSection
    ReviewsSection --> ReviewsClient
    ReviewsSection --> I18nUI
    Accounts --> APIClient
    TripsUI --> APIClient
    Itinerary --> APIClient
    MapUI --> APIClient
    ReviewsClient --> APIClient

    APIClient -->|"GET/POST/PATCH/DELETE /api/*"| Bootstrap
    Bootstrap --> Configure
    Configure --> AppModule
    AppModule --> Auth
    AppModule --> AccountsAPI
    AppModule --> TripsAPI
    AppModule --> ActivitiesAPI
    AppModule --> MapsAPI
    AppModule --> ReviewsAPI

    Auth --> AccountsAPI
    AccountsAPI --> DatabaseLayer
    TripsAPI --> DatabaseLayer
    ActivitiesAPI --> DatabaseLayer
    MapsAPI --> DatabaseLayer
    ReviewsAPI --> DatabaseLayer
    ReviewsAPI -->|"Private author/Admin evidence"| PrivateEvidence
    DatabaseLayer --> Drizzle
    Drizzle --> Postgres
    Migrations --> Postgres

    Specs --> Web
    Specs --> API
    Shared --> Specs
    Contracts --> APIClient
    Contracts --> API
    DataModels --> Drizzle

    WebTests --> Web
    APITests --> API
    BrowserTests --> Web
    BrowserTests --> API
    Tools --> Quality
    MapsReview --> MapUI
```

## 3. Repository folder skeleton

```text
ViVu/
|-- AGENTS.md
|-- IMPLEMENTATION.md
|-- README.md
|-- docker-compose.yml
|-- eslint.config.mjs
|-- package.json
|-- playwright.config.ts
|
|-- apps/
|   |-- api/
|   |   |-- drizzle.config.ts
|   |   |-- jest.config.cjs
|   |   |-- nest-cli.json
|   |   |-- package.json
|   |   |-- tsconfig.json
|   |   |-- drizzle/
|   |   |   |-- 0000_broken_ironclad.sql
|   |   |   |-- 0001_accounts.sql
|   |   |   |-- 0002_daily_activity_scheduling.sql
|   |   |   |-- 0003_discovery_catalog.sql
|   |   |   |-- 0004_content_moderation.sql
|   |   |   |-- 0005_trip_invitations.sql
|   |   |   |-- 0006_budget_expenses.sql
|   |   |   |-- 0007_reviews_and_attachments.sql
|   |   |   `-- meta/
|   |   |-- migrations/
|   |   |-- scripts/
|   |   |-- src/
|   |   |   |-- main.ts
|   |   |   |-- app.module.ts
|   |   |   |-- app.ts
|   |   |   |-- auth.ts
|   |   |   |-- config.ts
|   |   |   |-- database.ts
|   |   |   |-- http-error.filter.ts
|   |   |   |-- migrations.ts
|   |   |   |-- accounts/
|   |   |   |   |-- accounts.module.ts
|   |   |   |   |-- controller.ts
|   |   |   |   |-- registration.ts
|   |   |   |   |-- sessions.ts
|   |   |   |   |-- verification.ts
|   |   |   |   |-- google.ts
|   |   |   |   |-- passwords.ts
|   |   |   |   |-- mail.ts
|   |   |   |   |-- repository.ts
|   |   |   |   |-- policy.ts
|   |   |   |   |-- rate-limit.ts
|   |   |   |   |-- http.ts
|   |   |   |   `-- email-domain.ts
|   |   |   |-- trips/
|   |   |   |   |-- trips.controller.ts
|   |   |   |   |-- trips.service.ts
|   |   |   |   `-- dto.ts
|   |   |   |-- activities/
|   |   |   |   |-- activities.controller.ts
|   |   |   |   |-- activities.service.ts
|   |   |   |   `-- dto.ts
|   |   |   |-- maps/
|   |   |   |   |-- maps.controller.ts
|   |   |   |   |-- maps.service.ts
|   |   |   |   `-- maps-request.guard.ts
|   |   |   |-- reviews/
|   |   |   |   |-- reviews.controller.ts
|   |   |   |   |-- reviews.service.ts
|   |   |   |   |-- discovery-records.ts
|   |   |   |   |-- evidence-storage.ts
|   |   |   |   `-- dto.ts
|   |   |   `-- db/
|   |   |       |-- index.ts
|   |   |       |-- schema.ts
|   |   |       `-- relations.ts
|   |   `-- test/
|   |
|   `-- web/
|       |-- index.html
|       |-- package.json
|       |-- tsconfig.json
|       |-- vite.config.ts
|       |-- src/
|       |   |-- main.tsx
|       |   |-- App.tsx
|       |   |-- Trips.tsx
|       |   |-- api.ts
|       |   |-- styles.css
|       |   |-- accounts/
|       |   |   |-- AccountCard.tsx
|       |   |   `-- AuthBrand.tsx
|       |   |-- trips/
|       |   |   |-- CreateTripForm.tsx
|       |   |   |-- Discovery.tsx
|       |   |   |-- Home.tsx
|       |   |   |-- MyTrips.tsx
|       |   |   |-- PlannerHeader.tsx
|       |   |   |-- Profile.tsx
|       |   |   |-- TripAssistant.tsx
|       |   |   |-- TripMapHeader.tsx
|       |   |   |-- dates.ts
|       |   |   |-- destinations.ts
|       |   |   |-- draft.ts
|       |   |   |-- navigation.ts
|       |   |   |-- presentation.ts
|       |   |   `-- types.ts
|       |   |-- itinerary/
|       |   |   |-- Itinerary.tsx
|       |   |   |-- time.ts
|       |   |   `-- types.ts
|       |   |-- i18n/
|       |   |   |-- I18nContext.tsx
|       |   |   `-- useI18n.ts
|       |   |-- map/
|       |   |   |-- PersistentVietnamMap.tsx
|       |   |   |-- VietnamMap.tsx
|       |   |   |-- goong.ts
|       |   |   `-- useGoongSearch.ts
|       |   |-- reviews/
|       |   |   |-- api.ts
|       |   |   `-- translations.ts
|       |   |-- sprint3/
|       |   |   |-- fixtures.ts
|       |   |   |-- types.ts
|       |   |   `-- reviews/
|       |   |       |-- DiscoveryReviewsSection.tsx
|       |   |       `-- reviews-section.css
|       |   `-- assets/
|       `-- test/
|
|-- specs/
|   |-- README.md
|   |-- inventory.json
|   |-- _shared/
|   |-- user-management/
|   |-- trip-itinerary-management/
|   |-- collaborative-planning/
|   |-- budget-expense-management/
|   |-- service-discovery/
|   |-- discovery-and-external-contact/
|   |-- review-rating/
|   `-- review-summarization/
|
|-- tests/browser/
|-- tools/
|   |-- validate_docs.py
|   |-- init_accounts.cjs
|   |-- preview_mail.cjs
|   |-- browser-api.cjs
|   `-- maps-review/
|
`-- docs/
    |-- database-erd.md
    |-- database-guide.md
    `-- project-architecture.md
```

## 4. File and module associations

| File or folder | Role | Connects to |
|---|---|---|
| `apps/web/src/main.tsx` | Browser entry point | Creates React root and loads `App.tsx` |
| `apps/web/src/App.tsx` | Restores session and chooses account/trip UI | `accounts/AccountCard.tsx`, `Trips.tsx`, `/api/v1/me` |
| `apps/web/src/api.ts` | Shared JSON & `FormData` API client with CSRF header | Calls `/api/*` and normalizes HTTP failures |
| `apps/web/src/Trips.tsx` | Trip shell and page-level state | `trips/*`, `itinerary/*`, `map/*`, `api.ts` |
| `apps/web/src/accounts/AccountCard.tsx` | Registration and sign-in interface | Auth endpoints through `api.ts` |
| `apps/web/src/trips/*` | Trip creation, discovery, navigation, profile, and trip presentation | `Trips.tsx`, `DiscoveryReviewsSection.tsx`, and backend trip APIs |
| `apps/web/src/itinerary/Itinerary.tsx` | Activity planning interface | Activity endpoints through `api.ts` |
| `apps/web/src/i18n/*` | English/Vietnamese language context and hooks | `sprint3/reviews/DiscoveryReviewsSection.tsx` |
| `apps/web/src/map/*` | Persistent map, Goong map, and search | Goong/map API and trip map UI |
| `apps/web/src/reviews/*` & `apps/web/src/sprint3/reviews/*` | Unified `DiscoveryReviewsSection` UI, review fixtures, retry-safe `Idempotency-Key` submission, API `publicationState` display, and optional private `RECEIPT`/`PHOTO` upload client | `trips/Discovery.tsx`, `api.ts`, and `/api/discovery/:recordId/*` |
| `apps/api/src/main.ts` | NestJS process entry point | Creates app from `app.module.ts` and runs `configureApp` |
| `apps/api/src/app.module.ts` | Dependency and route composition root | Imports account module and registers trip, activity, map, and review controllers |
| `apps/api/src/app.ts` | HTTP middleware and server configuration | Security headers, CSRF/JSON/multipart validation, rate limiting, static web files |
| `apps/api/src/auth.ts` | Session guard and current-principal decorator | Protected NestJS controllers |
| `apps/api/src/accounts/accounts.module.ts` | Account module dependency graph | Database, mail, Google, password, session, verification, and rate-limit services |
| `apps/api/src/accounts/controller.ts` | Account/auth HTTP routes | Account services and `auth.ts` |
| `apps/api/src/trips/trips.controller.ts` | Trip HTTP routes | `TripsService` and `CurrentPrincipal` |
| `apps/api/src/trips/trips.service.ts` | Trip business rules and transactions | Drizzle, trip/member/day tables |
| `apps/api/src/activities/activities.controller.ts` | Activity HTTP routes | `ActivitiesService` and session guard |
| `apps/api/src/activities/activities.service.ts` | Activity scheduling, overlap, and version rules | Drizzle activity/day/trip tables |
| `apps/api/src/maps/*` | Map search and proxy endpoints | Map provider and request guard |
| `apps/api/src/reviews/*` | Place reviews, public rating aggregates, real image/PDF decoding & private evidence storage, and WBS 3.9 moderation hooks | Drizzle `reviews` / `review_attachments` tables, `SessionGuard`, and private file storage |
| `apps/api/src/db/schema.ts` | Database table definitions | PostgreSQL through Drizzle |
| `apps/api/src/db/relations.ts` | Drizzle relation definitions | Tables in `schema.ts` |
| `apps/api/src/db/index.ts` | Database exports | API services |
| `apps/api/src/database.ts` | PostgreSQL and Drizzle connection | `db/schema.ts`, migrations, and API services |
| `docker-compose.yml` | Local PostgreSQL service | Port `55432` and persistent volume |
| `specs/<feature>/contracts/openapi.json` | API contract for a feature | Frontend requests and backend route implementation |
| `specs/<feature>/data-model.md` | Feature entity and constraint design | Drizzle schema and service logic |
| `specs/<feature>/us-xxx-*/spec.md` | One independently testable user story | Implementation and acceptance tests |
| `tools/validate_docs.py` | Specification structure/link validation | `specs/` |
| `tools/maps-review/` | Fixture-based map review and browser checks | React map components without live external API keys |
| `docs/database-erd.md` | Full 14-table PostgreSQL ERD, constraints, and migration lineage | `apps/api/src/db/schema.ts` and `apps/api/drizzle/` |

## 5. Database relationship summary

For the complete 14-table schema (including signup verification, OAuth PKCE flows, rate limits, constraints, and migration lineage), see [database-erd.md](./database-erd.md).

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "has"
    USERS ||--o{ TRIPS : "owns"
    USERS ||--o{ TRIP_MEMBERS : "joins"
    TRIPS ||--o{ TRIP_MEMBERS : "contains"
    TRIPS ||--o{ TRIP_DAYS : "contains"
    TRIP_DAYS ||--o{ ACTIVITIES : "contains"
    USERS ||--o| GOOGLE_IDENTITIES : "may have"
    USERS ||--o{ REVIEWS : "authors"
    USERS ||--o{ REVIEW_ATTACHMENTS : "uploads"
    REVIEWS ||--o{ REVIEW_ATTACHMENTS : "attaches"

    USERS {
        uuid id PK
        text email UK
        text display_name
        text password_hash
        text auth_method
        text role
    }
    SESSIONS {
        uuid id PK
        uuid user_id FK
        text token_hash UK
        timestamp expires_at
    }
    TRIPS {
        uuid id PK
        uuid owner_id FK
        text title
        text destination
        date start_date
        date end_date
        text timezone
        integer version
    }
    TRIP_MEMBERS {
        uuid id PK
        uuid trip_id FK
        uuid user_id FK
        text role
        boolean active
    }
    TRIP_DAYS {
        uuid id PK
        uuid trip_id FK
        date date
        integer itinerary_version
    }
    ACTIVITIES {
        uuid id PK
        uuid trip_day_id FK
        text title
        timestamp start_at
        timestamp end_at
        text note
        integer position
        integer version
    }
    GOOGLE_IDENTITIES {
        text subject PK
        uuid user_id FK
    }
    REVIEWS {
        uuid id PK
        text discovery_record_id
        uuid author_user_id FK
        integer rating
        text content
        timestamp submitted_at
        text publication_state
        integer evidence_version
        text submission_key
        text payload_hash
    }
    REVIEW_ATTACHMENTS {
        uuid id PK
        uuid review_id FK
        uuid owner_user_id FK
        text discovery_record_id
        text kind
        text private_storage_reference
        text detected_format
        bigint size_bytes
        text upload_status
    }
```
