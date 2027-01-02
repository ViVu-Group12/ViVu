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
Mutations with a request body use JSON except for multipart review evidence uploads.
Bodyless logout and Trip deletion do not require a Content-Type header. Any
Cookie header retains the browser CSRF checks, even when Bearer credentials are supplied.

Migrations are additive, transactional and replay/checksum protected. Existing Trip
migration `001_trip_crud.sql` and Drizzle `0000_broken_ironclad.sql` are unchanged.
The single account migration preserves users and Trip ownership, normalizes emails,
and revokes old unproved sessions. The schema has 22 active tables and 11 Drizzle
journal entries: the baseline (`0000_broken_ironclad.sql`) through
`0010_provider_role.sql` (adding `decision_audit`, `trip_invitations`, `expenses`,
`reviews`/`review_attachments`, `provider_profiles`, `service_listings`, and the
server-controlled `PROVIDER` role grant).
The collaboration API and UI (#53, #62) return a six-character code to the Owner once
(`POST /api/v1/trips/:tripId/invitations`), store an email-bound keyed HMAC hash, and list
active pending invitations without secret codes (`GET /api/v1/trips/:tripId/invitations`).
The recipient signs in with the matching verified email and submits `{"code":"A1B2C3"}` to
`POST /api/v1/invitations/accept` within seven days (`JoinTripByCode` in My Trips). The API
limits acceptance to ten attempts per account per minute. Active members can read the Trip
member list (`GET /api/v1/trips/:tripId/members`; emails are exposed only to the Trip Owner),
and `GET /api/trips` returns each caller's `role` and active `memberCount`. Owners manage
invitations, Editor/Viewer roles, and confirmed member deactivation from `TripCollaborationPanel`
on the standalone Group & Expenses page (`#group/<tripId>`). Open it with `Manage Group` on a
saved Trip card, `Manage Group & Expenses` while editing, or the active Trip in the header.
Deactivation preserves `trip_members.id` for historical references
and revokes outstanding invitations for that email on the same Trip. See
[collaborative-planning evidence](specs/collaborative-planning/acceptance-evidence.md).

The catalog migration adds UUID records with unique provider IDs and source/region constraints. The scheduling migration preserves existing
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
Issue #33 enables Explore category controls, including local-food, and signed-in
catalog/manual filters and external contact actions. There is no separate catalog
page; Destinations keeps its existing interface. Apply migrations, then run
`npm run catalog:seed -w @vivu/api` for the six curated records.
See [catalog evidence](specs/service-discovery/acceptance-evidence.md) and
[contact evidence](specs/discovery-and-external-contact/acceptance-evidence.md).
US009 remains Partial against the approved Provider/shared-search scope; US020
remains Partial until real device telephone-handler invocation is verified.

US019 runs in the existing Explore screen and uses the same-origin API.
See [discovery setup](specs/discovery-and-external-contact/implementation.md)
for optional OpenAI and Google configuration. Server keys belong in the ignored
root `.env`. Keep them out of `VITE_` variables.

`npm run review:maps` serves a standalone synthetic map review at
`http://127.0.0.1:5180`, without `.env`, API keys, a database or live provider calls.
`npm run test:maps` and `npm run test:maps:browser` exercise that UI; fixture success
does not certify live Goong data or saved activities.
No deployment, remote CI result or live-provider success is claimed here.

## US017 and US018 · Reviews and ratings

Apply migration `0007_reviews_and_attachments.sql` using `npm run db:migrate`.
Explore loads public reviews and ratings by discovery record UUID. A signed-in
Traveler can submit text and a rating alone. The optional multipart upload
accepts JPEG, PNG or WebP and also accepts PDF for receipts. Images are
re-encoded before storage. Only explicitly selected photos on published
reviews are public. The private download requires the owner's session.

Set `REVIEW_EVIDENCE_DIR` to choose a private local directory. The default is
`.private-storage/review-evidence`. The provisional publication policy is
`PUBLISHED`. Set `REVIEW_PUBLICATION_POLICY=SUBMITTED` to hold new reviews
outside public results. See [verification and open decisions](specs/review-rating/acceptance-evidence.md).

## US022–US027 · Provider Portal & Admin Management

Apply migration `0010_provider_role.sql` using `npm run db:migrate` to allow server-controlled
`PROVIDER` role grants alongside `TRAVELER` and `ADMIN`. Signed-in Travelers and Providers access
the dedicated `#provider` workspace (`ProviderWorkspace`, hosting `ProviderProfileForm` and
`ProviderServicesPanel`) to apply, track verification decisions, and manage restaurant/hotel
listings. Signed-in Admins access the unified 4-tab `#admin` Management workspace
(`AdminWorkspace`, split into `AdminProvidersTab`, `AdminServicesTab`, `AdminReviewsTab`, and
`AdminHistoryTab`), which combines Provider/Listing approvals (`GET /api/admin/providers`,
`POST /api/admin/providers/:profileId/decisions`, `POST /api/admin/services/:serviceId/decisions`)
and Content moderation (`GET /api/admin/services`, `GET /api/admin/reviews`,
`POST /api/admin/services/:serviceId/moderation`, `POST /api/admin/reviews/:reviewId/moderation`).
Listing approval links confirmed `LINK_GOONG` records non-destructively so `CatalogDiscoveryService`'s
`RESOLVED_CATALOG_CTE` overlays approved Provider fields and cleanly reverts if hidden, rejected, or
archived. See [admin-moderation evidence](specs/admin-moderation/acceptance-evidence.md).
