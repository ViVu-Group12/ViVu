# ViVu local implementation

The existing US003-US004 Trip CRUD slice, rebuilt US001-US002 accounts and
US005-US006 daily scheduling share
apps/api and apps/web. Use Node >=22.22.3. The public dev-traveler-token and browser
localStorage fallback have been replaced by verified account sessions. The consolidated
Drizzle `0001_accounts.sql` migration adds account state and email-first signup
proofs before credential creation.

Follow [account startup and isolated database setup](specs/user-management/implementation.md),
[provider configuration](specs/user-management/gmail-setup.md) and
[acceptance evidence](specs/user-management/acceptance-evidence.md).

Trip reads still require active membership. Creation stores Trip/Owner/days atomically;
updates retain main's Owner/version/date checks and locking. Deletion still requires
X-Confirm-Delete matching the Trip ID. Account roles confer no Trip permissions.
Account cookies cover /api, allowing existing /api/trips alongside /api/v1 account
routes. Browser mutations require the configured Origin and X-Vivu-Request: 1.
Correctly shaped Bearer-only requests without a Cookie header are exempt from
those browser CSRF checks; protected routes still validate the live session.
Mutations declaring a body require JSON content type, including Bearer requests.
Bodyless logout and Trip deletion do not require a Content-Type header. Any
Cookie header retains the browser CSRF checks, even when Bearer credentials are supplied.

Migrations are additive, transactional and replay/checksum protected. Existing Trip
migration `001_trip_crud.sql` and Drizzle `0000_broken_ironclad.sql` are unchanged.
The single account migration preserves users and Trip ownership, normalizes emails,
and revokes old unproved sessions. The schema has 12 active tables and three Drizzle
journal entries: the baseline, `0001_accounts.sql` and
`0002_daily_activity_scheduling.sql`. The scheduling migration preserves existing
activities and adds note/version fields and integrity checks. There are no migration
hash-transition overrides; older private account histories require owner-controlled reconciliation.
The CLI applies migrations to the configured DATABASE_URL, normally the Compose
database `vivu`. Dedicated local `vivu_test` and `vivu_browser` databases support
API and browser tests. Database-backed API suites skip without TEST_DATABASE_URL.
Never delete existing database volumes.
Compose binds PostgreSQL to `127.0.0.1:55432` by default; use `POSTGRES_PORT` to
select another host port and keep `DATABASE_URL` consistent with it.

See [scheduling implementation](specs/trip-itinerary-management/implementation.md)
and [scheduling acceptance evidence](specs/trip-itinerary-management/acceptance-evidence.md)
for activity versioning/overlap confirmation, Goong configuration, the restored
Figma traveler interface and current local verification status. Live map search
requires a session and server-side rate limits; configure server-only
`GOONG_API_KEY` and browser-public `VITE_GOONG_MAPTILES_KEY` in ignored `.env`.
Category controls remain disabled; US009 catalog/manual filters are not implemented
by this increment, and issue #33 remains reserved for discovery.

US019 runs in the existing Explore screen and uses the same-origin API.
See [discovery setup](specs/discovery-and-external-contact/implementation.md)
for optional OpenAI and Google configuration. Server keys belong in the ignored
root `.env`. Keep them out of `VITE_` variables.

`npm run review:maps` serves a standalone synthetic map review at
`http://127.0.0.1:5180`, without `.env`, API keys, a database or live provider calls.
`npm run test:maps` and `npm run test:maps:browser` exercise that UI; fixture success
does not certify live Goong data or saved activities.
No deployment, remote CI result or live-provider success is claimed here.
