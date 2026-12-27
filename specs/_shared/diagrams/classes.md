# Current Domain Class Diagram

This is a proposed conceptual design consistent with the active scope. Source
ingestion, review publication/evidence handling and exact persistence choices remain open. Earlier
Provider/Booking class diagrams are [historical](https://github.com/VuxLaan156/ViVu/blob/c7406e8/docs/archive/shared-review-baseline/README.md).

```mermaid
classDiagram
  class User {
    +id
    +role TravelerProviderOrAdmin
  }
  class ProviderProfile {
    +ownerUserId
    +status
    +version
  }
  class ServiceListing {
    +providerProfileId
    +status
    +visibility
    +version
  }
  User "1" --> "0..1" ProviderProfile
  ProviderProfile "1" --> "0..*" ServiceListing
  class Trip {
    +id
    +ownerId
    +timezone
  }
  class TripMember {
    +role OwnerEditorViewer
    +status
  }
  class TripDay {
    +date
    +itineraryVersion
  }
  class Activity {
    +position
    +startAt
    +endAt
  }
  class Expense {
    +amountVnd
    +payerMemberId
  }
  class ExpenseShare {
    +amountVnd
  }
  User "1" --> "0..*" TripMember
  Trip "1" --> "1..*" TripMember
  Trip "1" --> "1..*" TripDay
  TripDay "1" --> "0..*" Activity
  Trip "1" --> "0..*" Expense
  Expense "1" --> "1..*" ExpenseShare
  TripMember "1" --> "0..*" ExpenseShare
```

DiscoveryRecord and authorized ReviewEvidence are read-side domains. A review
summary contains attributed aspect-level Claims plus evidence version/coverage;
it does not assert verified use. OrderingPreview is transient and has no write
authority. See [database design](../design/database.md) for cross-row invariants.


Optional review integration: US017 stores Review → ReviewAttachment → private ReviewEvidenceAsset, linked to the author and discovery record. US018 reads eligible public reviews and aggregates. Reviews are optional and require no proof or matching itinerary Activity; optional attachments do not determine review eligibility or establish authenticity. Private attachments are excluded from public reads and US021 inputs. Publication policy and authorized evidence-review roles remain open; visibility changes invalidate aggregates and summary evidence.
