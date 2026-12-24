# collaborative-planning Shared Data Model

Trip collaboration uses `trip_members` (from baseline `0000_broken_ironclad.sql`) and `trip_invitations` (added in `apps/api/drizzle/0004_trip_invitations.sql`).

## Entities & Constraints

### `trip_members`
- Unique `(trip_id, user_id)` prevents duplicate memberships per Trip/User (`US013-AC04`).
- Role check: `role IN ('OWNER', 'EDITOR', 'VIEWER')`.
- Partial unique index `one_active_trip_owner` guarantees at most one active `OWNER` per Trip (`US014-AC04`).
- Soft deactivation (`active = false`) preserves `trip_members.id` so historical financial references remain valid (`US014-AC05`) and re-inviting a removed Traveler reactivates the same `member.id` with the new invitation's role (`US013-AC02`).

### `trip_invitations`
- `id` (`uuid`, PK, `gen_random_uuid()`), `trip_id` (`uuid`, FK → `trips(id)` `ON DELETE CASCADE`).
- `email` (`text`, `CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 1 AND 254)`).
- `role` (`text`, `CHECK (role IN ('EDITOR', 'VIEWER'))`).
- `code_hash` (`text`, `UNIQUE`): stores `HMAC-SHA256(AUTH_SECRET, "trip-invitation:" + email + ":" + UPPER(code))` — never stores raw six-character codes.
- `expires_at` (`timestamptz`): set to `clock_timestamp() + interval '168 hours'` (7 days).
- `consumed_at` (`timestamptz`, nullable) and `revoked_at` (`timestamptz`, nullable) with mutual-exclusion check `CHECK (consumed_at IS NULL OR revoked_at IS NULL)`.
- Index `trip_invitations_trip_email` on `(trip_id, email)` supports revoking all pending invitations for a deactivated member's email on the same Trip.

## Locking & Consistency
- All collaboration mutations lock the parent `trips` row `FOR UPDATE` before child `trip_members` / `trip_invitations` rows (matching `TripsService` and `ActivitiesService`) to serialize concurrent accepts, role updates, deactivation, itinerary writes, and Trip deletion without deadlocks.
- Read endpoints (`GET /invitations`, `GET /members`) use trip-first `FOR SHARE` locks; `GET /members` returns `email` only to the Trip Owner.

Follow the [database design](../_shared/design/database.md) and
[scope amendment](../_shared/business/scope-update.md). Provider profiles and owned listings are specified separately in [Provider Management](../provider-management/data-model.md); they never grant private Trip access. Reservation, Slot inventory and Booking-verification models remain excluded.
Requests/results are defined in [the contract](contracts/openapi.json).
