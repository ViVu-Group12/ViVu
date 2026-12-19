# Issue #59 Acceptance Evidence — US023 & US024 Provider Service Listings and Catalog Integration

Branch: `feat/59-provider-service-listings` (branched from `origin/main` at `59df33f`)

## Verification Commands & Outcomes

All checks below ran in `C:\Users\Lan\Documents\Github\ViVu-tasks\feat-59-provider-service-listings` against an isolated disposable PostgreSQL 18 cluster (`TEST_DATABASE_URL` configured, `MAIL_MODE=preview`), which was stopped and deleted after execution:

- `python tools/validate_docs.py`: **PASS** (`155` Markdown files, `10` features, `23` user stories, `169` acceptance scenarios, `10` JSON API contracts)
- `npm exec -w @vivu/api -- drizzle-kit check`: **PASS** (`0004_provider_service_listings.sql` verified against Drizzle snapshot/schema)
- `npm run lint`: **PASS** (`0` errors; `2` pre-existing warnings in unrelated `VietnamMap.tsx` and `maps-review/main.tsx`)
- `npm run typecheck`: **PASS** (`@vivu/api` and `@vivu/web`)
- `@vivu/web` Vitest (`happy-dom`): **PASS** (`10/10` files passed, `54/54` tests passed; includes `apps/web/test/ProviderServicesPanel.spec.tsx` `3/3`)
- `npm test -w @vivu/api`: **PASS** (`20/20` suites passed, `227/227` tests passed, `0` skipped; includes `apps/api/test/provider-services.spec.ts`, `accounts-migrations.spec.ts`, `drizzle-migrations.spec.ts`, and `catalog-discovery.spec.ts`)
- `npm run build`: **PASS** (`nest build` and `tsc -b && vite build`)

## Scope & Cross-Branch Notes

- `provider_profiles` and `service_listings` follow the shared Sprint 3 schema used by PR #73 (`US022`) and PR #75 (`US025–US027`), which are open separate branches not merged onto `origin/main` yet.
- Accordingly, HTTP tests in `provider-services.spec.ts` seed `provider_profiles` and Admin `APPROVED` / `REJECTED` SQL states directly to test re-approval withdrawal, rejection visibility, catalog overrides, and archive behavior independently of PR #73/#75; integrated Sprint 3 Admin UI end-to-end review remains tracked under `T006`.
- Live Goong place-candidate HTTP calls were verified through the mockable `PLACE_MATCH_LOOKUP` boundary (`MapsService` live fallback requires `GOONG_API_KEY`).
