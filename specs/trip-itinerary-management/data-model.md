# trip-itinerary-management Shared Data Model

Trip, TripMember, TripDay and Activity. Preserve one active Owner, valid date ranges, overlap confirmation and current day version. Activity.position and TripDay.itineraryVersion protect confirmed/manual ordering; LLM has no write authority.

Follow the [database design](../../docs/design/database.md) and
[scope amendment](../../docs/business/scope-update.md). No Provider, reservation,
Slot inventory or Booking-verification model is part of active implementation.
Requests/results are defined in [the contract](contracts/openapi.json).
