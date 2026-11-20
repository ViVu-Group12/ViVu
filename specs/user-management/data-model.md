# user-management Shared Data Model

User (Traveler/Admin), normalized email and hashed credentials; Session token hash/expiry/revocation. Public registration sets Traveler and accepts no role field.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). No Provider, reservation,
Slot inventory or Booking-verification model is part of active implementation.
Requests/results are defined in [the contract](contracts/openapi.json).
