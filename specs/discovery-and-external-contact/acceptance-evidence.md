# US019 acceptance evidence

The 2026-11-28 Windows smoke run used Node.js 22.22.3 and the pre-integration
US019 working tree. Manual museum search and live OpenAI interpretation each
returned HTTP 200 with one starter-catalog record. A public-knowledge request
returned two linked sources. The run did not exercise live Google Places or
Google Maps Embed.

The pre-integration PR review fixes are recorded at `a2875fe`.
`npm run verify` passed on Node.js 22.22.3 with 53 API tests, including 10
disposable PostgreSQL tests, and 5 web tests. Provider behavior in those tests
used controlled responses.

Live Places coverage, accessibility and menu evidence, provider latency and
production configuration remain separate checks. Issue #45 tracks extraction
benchmarking.

## Integration with main

On 2026-12-09, the PR #47 integration candidate used base `98e3d5a`,
Node.js 22.22.3 and disposable PostgreSQL 18. Documentation validation counted
119 scenarios. Lint, TypeScript, both application builds, 41 web tests and
200 API tests passed on the initial run. Two pre-existing Accounts suites
exceeded the local 5-second timeout, with one subsequent scrypt capacity failure.
Both suites passed all 24 tests when rerun with a 25-second timeout. No shared
test timeout changed. A formatting check with checkout line endings normalized
passed for all 22 TypeScript and CSS files in the PR diff.

Two Chromium checks passed against the built API and the same-origin Vite
proxy using a dedicated browser database. The US019 check opened a catalog
result and prefilled the Trip form while the Trip list remained empty. The
Goong regression exercised the existing MapLibre worker and selected-place
popup with provider fixtures.
