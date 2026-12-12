# collaborative-planning Shared Data Model

TripMember and Invitation. Owner/Editor/Viewer are per-Trip permissions. Match invite email, expiry and single use; revoke access on deactivation without losing financial history.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). Provider profiles and owned listings are specified separately in [Provider Management](../provider-management/data-model.md); they never grant private Trip access. Reservation, Slot inventory and Booking-verification models remain excluded.
Requests/results are defined in [the contract](contracts/openapi.json).
