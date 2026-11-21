# Current Use Case Map

Authority: [current scope](../business/scope-update.md). This Mermaid actor–goal
map describes active interactions; it is not a claim of strict UML use-case notation.
The [previous diagrams](https://github.com/VuxLaan156/ViVu/blob/c7406e8/docs/archive/shared-review-baseline/README.md) are historical.

```mermaid
flowchart LR
  V[Visitor or Traveler] --> D([US009 Manual discovery])
  V --> N([US019 Natural-language discovery])
  V --> C([US020 Open website or call])
  V --> R([US021 Read evidence-linked summary])
  T[Authenticated Traveler] --> A([US001-002 Account and session])
  T --> P([US003-006 Private Trip and Activities])
  O[Trip Owner or Editor] --> S([US007 Preview selected order])
  O --> W([Explicit confirmed order write])
  S -. user reviews .-> W
  Owner[Trip Owner] --> M([US013-014 Invitations and permissions])
  Owner --> E([US015 Expense entry])
  Member[Active Trip member] --> B([US016 Shares and balances])
```

Discovery, contact and summary operations never create an itinerary or reservation.
Viewer cannot perform planning writes. Admin details and review publication/moderation
remain open; withdrawn Provider/Booking actors and cases are not active.


Optional review integration: US017 stores Review → ReviewAttachment → private ReviewEvidenceAsset, linked to the author and discovery record. US018 reads eligible public reviews and aggregates. Reviews are optional and require no proof or matching itinerary Activity; optional attachments do not determine review eligibility or establish authenticity. Private attachments are excluded from public reads and US021 inputs. Publication policy and authorized evidence-review roles remain open; visibility changes invalidate aggregates and summary evidence.
