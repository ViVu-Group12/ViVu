# Daily activity scheduling implementation

Issue: [#9](https://github.com/VuxLaan156/ViVu/issues/9). Branch:
`feat/9-daily-activity-scheduling`, based on account integration `2f08c9a`.
This increment implements [US005](us-005-manage-activities/spec.md) and
[US006](us-006-confirm-overlaps/spec.md). It depends on the existing account and
Trip CRUD modules; it does not replace them.

## Saved road routes (US028)

[Issue #81](https://github.com/ViVu-Group12/ViVu/issues/81) adds the
[route view](us-028-view-itinerary-routes/spec.md) to the existing Itinerary tab.
See [local verification](route-acceptance-evidence.md) for results and limitations.
Apply `npm run db:migrate` before starting the updated API. Migration
`0011_activity_coordinates` leaves existing rows unlocated. Use the existing
server-only `GOONG_API_KEY` with Directions access and the public
`VITE_GOONG_MAPTILES_KEY`. There are no additional credentials.

Choose **Find places on map**, select a result and **Add to day**, then save the
Activity. Explore selections with coordinates also populate the draft. Repeat for
another place on that day. The pin numbers match the schedule, even when a manual
Activity has no location. Repeated visits at one point share a marker. Text entries
and older Activities without coordinates stay editable and are excluded from distance.
To include such a place, select and save its mapped location as an Activity.
Editing the text or time preserves the saved point.

The vehicle selector applies to all days in the current view and defaults to Car.
Bicycle requests Goong's `bike` profile. This is separate from the AI order
preference. Only committed order affects the blue line. Each day starts afresh.
The Trip total sums metres before display rounding. An em dash means there is
no pair of mapped stops. Identical consecutive points count as zero. Retry failed
directions or reload a changed plan. A failed leg makes the corresponding daily
and Trip totals unavailable while leaving successful lines and manual controls usable.

The authenticated `GET /api/trips/{tripId}/days/{dayId}/routes/{activityId}`
accepts `vehicle` and `expectedVersion`. It resolves the next located Activity
inside that TripDay. It returns metres and decoded longitude/latitude pairs.
The web view loads up to two legs concurrently and reuses successful responses
for unchanged days in the current mode. A new mode or changed day can incur
one Directions request per non-coincident leg. Rate limits are 60/account
and 180/IP per minute, in addition to the shared Goong queue and timeout.
A quota error stops the remaining queue. Retry after the rate window clears.
Check the Drizzle sequence and snapshot parent again if another schema branch
lands before this one.

## User workflow

Sign in, create or locate a Trip, and choose **Open Map**, then the **Itinerary** tab. Select a day and
use **Add Activity** to enter a name, local start/end times and optional notes.
Select a saved activity to edit or remove it. Changes persist through reload;
the URL hash identifies the selected Trip. Viewer memberships can read the
itinerary and have no editing controls.

An overlap response saves nothing. Adjust the times, cancel, or explicitly choose
**Keep overlap & save**. A stale write disables saving until **Reload Latest**;
the draft remains available for review, and overlap confirmation must be renewed.
Times use the Trip timezone, independently of the browser timezone. Nonexistent
and ambiguous daylight-saving inputs require choosing an unambiguous time.

The UI follows Figma Concept A's A2/A3 shared map header, [A3 itinerary](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=43-212)
and [A14 conflict states](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=162-559).
The downloaded background/vector assets live under `apps/web/src/assets/itinerary/`.
The live map uses Goong tiles and place search. Manually entered activities have no
geographic coordinates, so this increment does not fabricate activity pins,
directions, ratings or travel times. Exact-selection itinerary ordering preview
and confirmed/manual reorder ([US007](us-007-suggest-selected-activity-order/spec.md),
issue #35) are implemented on the same itinerary panel; US009 catalog/manual filters
and group expenses are separate increments.

## API and persistence

The implemented routes use `/api`, matching the existing Trip API:

| Method and path | Behavior |
|---|---|
| `GET /trips/{tripId}/itinerary` | Private Trip, current membership role, ordered days and saved activities |
| `POST /trips/{tripId}/days/{dayId}/activities` | Add an activity to an authorized day |
| `PATCH /trips/{tripId}/activities/{activityId}` | Replace the activity's editable fields |
| `DELETE /trips/{tripId}/activities/{activityId}` | Delete using a JSON body containing `expectedVersion` |
| `POST /trips/{tripId}/days/{dayId}/ordering-suggestions` | Read-only OpenAI ordering preview for `>= 2` selected same-day activities (`20/min` per account, `60/min` per IP) |
| `PATCH /trips/{tripId}/days/{dayId}/activity-order` | Atomically apply a confirmed or manually chosen order for selected same-day activities |
| `GET /trips/{tripId}/days/{dayId}/routes/{activityId}` | Read road distance and decoded Goong geometry to the next located activity in saved order (`60/min` per account, `180/min` per IP) |

Write payloads and responses are defined in the [contract](contracts/openapi.json).
Ordering suggestions read `OPENAI_API_KEY` and `VIVU_ORDERING_MODEL` (falling back
to `OPENAI_MODEL`); when unset or unavailable, `POST /ordering-suggestions` returns
`503 ORDERING_ASSISTANCE_UNAVAILABLE` while manual `PATCH /activity-order` remains usable.
`expectedVersion` always means the current `TripDay.itineraryVersion`. Every
successful activity mutation advances that version; edits also advance
`Activity.version`. The current client and API use the existing real session cookie,
Origin checks, JSON content type and `X-Vivu-Request: 1` header.

Transactions lock Trip, active membership and TripDay before writing. The API checks
Owner/Editor rights, all parent relationships, timestamp ordering and both local
dates. Nonmembers/inactive members receive 404; Viewer writes receive 403. An
overlap returns `OVERLAP_CONFIRMATION_REQUIRED`; a stale version returns
`STALE_ITINERARY`. Neither changes data or versions.

Changing a Trip timezone rejects existing activities that would fall outside their
assigned local day. Accepted timezone changes advance all retained day versions so
open drafts cannot save using an obsolete timezone. Switching Trips remounts the
itinerary so unsaved drafts cannot transfer to another Trip.

The generated additive Drizzle migration adds activity `note`/`version` and
nonblank-title/nonnegative-version/position checks. Existing valid activities are
preserved, and migration replay is tested. Existing migration SQL remains unchanged.
Invalid historical activity data may require explicit correction before the new
constraints can apply; no automatic data deletion or repair is performed.

## Running and verifying

### Goong itinerary map

The traveler interface is restored from historical ViVu commit `1a252c3`: home,
My Trips, create/edit group, destinations/detail, Explore, profile and the
itinerary header/welcome presentation. Account name editing retains main's real
profile update behavior through an accessible profile dialog. Historical example
cards and unimplemented preferences/assistant features keep their explicit design
or later-sprint labels. Goong and the current scheduling API remain in use.

The itinerary uses Goong tiles and text place search
through MapLibre. Configure `VITE_GOONG_MAPTILES_KEY` (public browser tile key) and
`GOONG_API_KEY` (server-only REST key) in the root ignored `.env`; restart the web
and API processes after changes and rebuild for production. Live read-only
`/api/v1/maps/places` and `/api/v1/maps/places/{placeId}` endpoints require an active
session before validating requests or calling Goong. Missing, invalid, expired or
revoked sessions return 401. Shared PostgreSQL rate-limit counters allow 20 search
and 60 detail requests per account per minute, plus 60 search and 180 detail
requests per IP per minute; exhausted budgets return 429 with Retry-After.
Existing upstream pacing, pending-request bounds and timeouts still apply; these
application controls do not replace deployment-level DDoS protection or provider
spending limits. Category controls remain disabled for the separate discovery
issue. Ordinary text search permits Vietnam-wide navigation. The isolated local
review fixture server uses synthetic data and does not call these live endpoints.

Selecting a POI changes only the map. Add to day opens an authorized Owner/Editor
activity draft with the selected place name; the existing explicit Save action,
version checks and overlap confirmation still govern persistence. Existing unsaved
drafts require confirmation before replacement. Viewers can browse the map without activity write controls. Unsupported ratings
and prices are never invented or persisted, and manual text-only activities have
no invented coordinates; selected map or Explore coordinates persist only on
explicit Save (US028). Additional working specifications and evidence stay in
ignored `.local/issue9-goong/`.

Search and selection preserve the existing MapLibre map instance. Recommended and
itinerary views use the same Figma A2/A3 header presentation.

The activity migration is generated after main's consolidated account migration,
preserving its SQL and snapshot. The upgrade test checks existing account, session
and activity data and retains the applied migration history.

### Commands

Use the existing [account startup guide](../user-management/implementation.md).
Apply `npm run db:migrate` to the intended development database before starting the
updated application, then run `npm run dev:api` and `npm run dev:web`.
Use dedicated test/browser databases; never reset shared application data.
Docker Compose binds PostgreSQL to `127.0.0.1:55432` by default. Set `POSTGRES_PORT`
to choose another host port and match that port in `DATABASE_URL`; do not delete
existing volumes to resolve a port conflict.

For a standalone map UI review, run `npm run review:maps` and open
`http://127.0.0.1:5180`. The harness uses synthetic place fixtures and a local map
style without `.env`, provider keys, PostgreSQL or external Goong requests. Try
`cafe`, `park`, `hotel`, `no-match` or `error`. Selection and Add to day open demo
state only; the harness cannot verify live provider data or scheduling persistence.
Run `npm run test:maps` for map type/unit checks and `npm run test:maps:browser`
for browser checks; the browser command starts its own fixture server.

Run `npm run verify`, `npm run build`, `npm run format:check` and
`npm run test:e2e`. The scheduling API cases are in
`apps/api/test/activities.spec.ts`, browser cases in `tests/browser/activities.spec.ts`,
and timezone cases in `apps/web/test/itinerary-time.spec.ts`.
Local results and scenario mapping belong in [acceptance evidence](acceptance-evidence.md).
