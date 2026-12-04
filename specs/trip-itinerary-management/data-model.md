# trip-itinerary-management Shared Data Model

Trip, TripMember, TripDay and Activity. Preserve one active Owner, valid date ranges, overlap confirmation and current day version. Activity.position and TripDay.itineraryVersion protect confirmed/manual ordering; LLM has no write authority.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). Provider profiles and owned listings are specified separately in [Provider Management](../provider-management/data-model.md); they never grant private Trip access. Reservation, Slot inventory and Booking-verification models remain excluded.
Requests/results are defined in [the contract](contracts/openapi.json).
