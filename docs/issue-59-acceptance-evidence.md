# Issue #59 Acceptance Evidence — US023 & US024 Provider Service Listings and Catalog Integration

Branch: `feat/59-provider-service-listings` (merged with `origin/main` at `1781c39`, including US022 / PR #73 and US027 / PR #68)

## Verification Commands & Outcomes

Checks below ran locally on Linux against the merged branch after renumbering the listing migration to `0009_provider_service_listings.sql` and applying PR #78 review fixes (`TEST_DATABASE_URL` was unset locally because no PostgreSQL instance is running on `localhost:55432`; PostgreSQL-backed suites are verified in CI):

- `python3 tools/validate_docs.py`: **PASS** (`159` Markdown files, `10` features, `23` user stories, `169` acceptance scenarios, `10` JSON API contracts)
- `python3 tools/test_validate_docs.py`: **PASS** (`4/4` tests)
- `npm run db:check`: **PASS** (`0009_provider_service_listings.sql` verified against Drizzle snapshot/schema)
- `npm run format:check`: **PASS**
- `npm run lint`: **PASS** (`0` errors; `2` pre-existing warnings in unrelated `VietnamMap.tsx` and `maps-review/main.tsx`)
- `npm run typecheck`: **PASS** (`@vivu/api` and `@vivu/web`)
- `@vivu/web` Vitest (`happy-dom`): **PASS** (`17/17` files passed, `100/100` tests passed; includes `apps/web/test/ProviderServicesPanel.spec.tsx` `5/5`)
- `npm test -w @vivu/api`: **PASS (non-DB)** (`20/20` non-DB suites passed, including `apps/api/test/provider-services-unit.spec.ts`; `13` PostgreSQL-backed suites skipped locally without `TEST_DATABASE_URL` and pending CI Postgres verification)
- `npm run build`: **PASS** (`nest build` and `tsc -b && vite build`)

## Scope & Cross-Branch Notes

- `provider_profiles` is owned by `0008_provider_profiles.sql` (merged in PR #73 / US022) and `service_listings` is added by `0009_provider_service_listings.sql` with a partial unique index `service_listings_active_discovery_record_idx` (`WHERE discovery_record_id is not null and status <> 'ARCHIVED'`).
- Admin content moderation (`US027`, PR #68) is merged on `main`, and `apps/api/test/moderation-postgres.spec.ts` now uses the real `service_listings` migration.
- Admin approval queue/decision execution (`US025–US026`, PR #75) remains open on a separate branch; `apps/api/test/provider-services.spec.ts` uses real `SessionGuard` sessions and seeds Admin `APPROVED`/`REJECTED` transitions + `decision_audit` rows directly while integrated Sprint 3 Admin UI review stays tracked under `T006`.
- Live Goong place-candidate HTTP calls are rate-limited via `MapsRequestGuard` and verified through the mockable `PLACE_MATCH_LOOKUP` and `MapsService` boundaries (`GOONG_API_KEY` required for live upstream calls).
