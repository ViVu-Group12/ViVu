# Issue #33 acceptance evidence

Verified locally on 12 December 2026 using Edge, the Goong demo, and an isolated
PostgreSQL database seeded with six hand-curated catalog records. The seed reads
a local data file and performs no network requests. Goong supplied map coordinates
and remains the live map search provider. The separately labeled demo examples
were excluded from catalog counts.

| Criterion | Result | Evidence |
|---|---|---|
| US009-AC01 | Pass | Public catalog returned six eligible records across four kinds. Edge showed the fine arts museum's official tourism source and its published date of 22 January 2026. The PostgreSQL discovery suite excluded an ineligible fixture. |
| US009-AC02 | Pass | Catalog pagination returned four records on page one and two on page two with no duplicate IDs. Selecting Đà Nẵng, Destination, and a VND 60,000 maximum returned two results in both the browser and API. |
| US009-AC03 | Pass | The resort details marked price, rating, source date, and ingredients and cross-contact as unknown. Goong details also state that ingredient and cross-contact information is unknown. |
| US020-AC01 | Pass | The resort details showed an HTTPS website and a normalized telephone link from the venue contact page. |
| US020-AC02 | Pass | Edge opened the official contact URL in a new tab. The test intercepted the external response and observed zero ViVu API writes during the contact checks. |
| US020-AC03 | Pass at browser boundary | The call action targeted the expected tel URI. The test intercepted that action and observed zero ViVu API writes. A physical handset's dialer was not launched. |
| US020-AC04 | Pass | The museum missing contact data had a separate explanation for each channel and exposed neither link. PostgreSQL API tests rejected unsafe values. Frontend tests verified that a valid channel stays available when the other channel is missing. |

## Reproduce in the demo

1. Apply migrations, then run `npm run catalog:seed -w @vivu/api`.
2. Open `/discover` as a guest or sign in and open **Filters & place details** in Explore.
3. Page through the catalog. Select Đà Nẵng, Destination and a VND 60,000 price
   limit. The two museums should be the only catalog results.
4. Open Bảo tàng Mỹ thuật Đà Nẵng to see the source and missing contact states.
5. Clear filters and open InterContinental Danang Sun Peninsula Resort to see
   the verified contact links and explicit unknown details.

## Automated checks

Documentation validation and both workspace typechecks passed. Lint reported
two existing warnings. `npm run verify` passed all 175 API tests and 43 web tests. Verification used a
temporary Vite allowlist for locally linked dependencies in the worktree.
The production build also passed, and the built app returned HTTP 200 for
`/discover` and its JavaScript bundle.

An upgrade from the three existing `main` migrations to the four PR migrations
preserved the existing test Traveler and was safe to replay. The browser
verified guest catalog access in UTC and the Vietnam source date remained
22 January. Anonymous Goong requests received HTTP 401. The provenance importer
rejected unsupported URLs and the read path suppressed an invalid stored URL.
`npm audit --omit=dev` reported zero runtime vulnerabilities. The dependency
lockfile matches the PR base.

[Issue #33](https://github.com/VuxLaan156/ViVu/issues/33) ·
[Da Nang tourism catalog source](https://danangfantasticity.com/en/discovery/plan-your-da-nang-journey-2026-updated-admission-prices-for-attractions-and-tourist-sites) ·
[Official resort contacts](https://www.danang.intercontinental.com/contact-us/)
