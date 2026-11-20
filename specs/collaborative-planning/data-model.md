# collaborative-planning Shared Data Model

TripMember and Invitation. Owner/Editor/Viewer are per-Trip permissions. Match invite email, expiry and single use; revoke access on deactivation without losing financial history.

Follow the [database design](../../docs/design/database.md) and
[scope amendment](../../docs/business/scope-update.md). No Provider, reservation,
Slot inventory or Booking-verification model is part of active implementation.
Requests/results are defined in [the contract](contracts/openapi.json).
