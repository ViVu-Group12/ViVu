# ViVu local implementation

The existing US003-US004 Trip CRUD slice and rebuilt US001-US002 accounts share
apps/api and apps/web. Use Node >=22.22.3. The public dev-traveler-token and browser
localStorage fallback have been replaced by verified account sessions. Migration003 adds email-first signup proofs before credential creation.

Follow [account startup and isolated database setup](specs/user-management/implementation.md),
[provider configuration](specs/user-management/gmail-setup.md) and
[acceptance evidence](specs/user-management/acceptance-evidence.md).

Trip reads still require active membership. Creation stores Trip/Owner/days atomically;
updates retain main's Owner/version/date checks and locking. Deletion still requires
X-Confirm-Delete matching the Trip ID. Account roles confer no Trip permissions.
Account cookies cover /api, allowing existing /api/trips alongside /api/v1 account
routes. Mutations require the configured Origin, JSON and X-Vivu-Request: 1.

Migrations are additive, transactional and replay/checksum protected. Existing Trip
migration 001 is unchanged; migration002 preserves data and revokes old unproved
sessions. The normal CLI targets the separate vivu_rebuild database; no existing
application database is implicitly upgraded. Never delete existing database volumes.
No deployment, remote CI result or live-provider success is claimed here.
