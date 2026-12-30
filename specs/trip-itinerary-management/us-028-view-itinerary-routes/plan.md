# US028 implementation plan

1. Extend Activity with optional coordinates via an additive Drizzle migration. Preserve version and overlap checks.
2. Resolve an adjacent pair from the authorized day snapshot. Release database locks before calling [Goong Directions V2](https://help.goong.io/kb/rest-api-v2/directions-rest-api-v2/directions-v2/). Send only coordinates, vehicle and server credential. Validate the first route's single leg and encoded geometry.
3. Bound concurrency and reuse completed legs in the view. Draw only the active day on the persistent MapLibre map. Keep the vehicle independent of US007 preferences.
4. Run PostgreSQL, provider fixture, web and browser checks. Recheck migration order when integrating concurrent schema PRs.
