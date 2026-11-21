# Current Assistance and Contact Sequences

These proposed flows preserve the user-confirmed boundaries. Old booking
sequences are [historical](https://github.com/VuxLaan156/ViVu/blob/c7406e8/docs/archive/shared-review-baseline/README.md).

## Natural-language discovery and external contact

```mermaid
sequenceDiagram
  actor U as Visitor or Traveler
  participant UI as Web
  participant API as Discovery API
  participant L as Read-only LLM interpreter
  participant S as Authorized source repository
  U->>UI: Enter query or choose manual filters
  UI->>API: Query and visible user constraints
  opt Natural-language query
    API->>L: Interpret filters without write tools
    L-->>API: Untrusted structured proposal
  end
  API->>API: Validate schema, ambiguity and hard exclusions
  API->>S: Retrieve eligible source-backed records
  S-->>API: Records, provenance and unknown states
  API-->>UI: Editable filters, results or clarification
  U->>UI: Choose website or call action
  UI->>UI: Validate destination and invoke external handler
  Note over UI,API: No reservation or itinerary mutation
```

## Selected-Activity order and evidence-linked summary

```mermaid
sequenceDiagram
  actor U as Authorized user
  participant UI as Web
  participant API as Application API
  participant L as Read-only model adapter
  participant DB as Data and evidence
  U->>UI: Select existing same-day Activities
  UI->>API: Selected IDs and current day version
  API->>L: Request exact-selection ordering preview
  L-->>API: Untrusted proposed ID order
  API->>API: Verify exact IDs and permissions
  API-->>UI: Read-only preview or error
  U->>UI: Explicitly confirm desired order
  UI->>API: Ordered IDs and expectedVersion
  API->>DB: Lock day, recheck and update selected positions atomically
  Note over API,DB: No implicit date, time or destination changes
  U->>UI: Request review summary
  UI->>API: Record ID
  API->>DB: Obtain authorized distinct current review evidence
  API->>L: Summarize supplied evidence without write tools
  L-->>API: Claims and source references
  API->>API: Validate IDs, excerpts, context and evidence version
  API-->>UI: Overview, pros/cons, notable details and coverage
```

The ordering and summary sections are independent user actions, not a requirement
to summarize reviews after every reorder. Failure preserves manual planning and
original-review access; summary/search never apply an order.


Optional review integration: US017 stores Review → ReviewAttachment → private ReviewEvidenceAsset, linked to the author and discovery record. US018 reads eligible public reviews and aggregates. Reviews are optional and require no proof or matching itinerary Activity; optional attachments do not determine review eligibility or establish authenticity. Private attachments are excluded from public reads and US021 inputs. Publication policy and authorized evidence-review roles remain open; visibility changes invalidate aggregates and summary evidence.
