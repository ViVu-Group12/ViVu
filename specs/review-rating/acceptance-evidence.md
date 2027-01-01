# Review and rating acceptance evidence

Verified on 28 December 2026 on `feat/55-optional-reviews-and-public-ratings` against `main` at `fd3725a`.

`python tools/identify_build.py` fingerprints file bytes.

Source build SHA-256: `15191495c90b23b723a05e0aa7b33e08dfa67d16991b410b14da7c8a90dfcf6d`.

The staged LF checkout produced `2391a3ba7e1319b38a9c3e054855fd3fd21abaf593d8e37af10d7e8f117a0916`.

## Photo consent and publication

Option B allows the author to list selected PHOTO IDs in `publicEvidenceIds`, a subset of `evidenceIds`. The public attachment route in the [API contract](contracts/openapi.json) requires an eligible record and a published parent review. Receipts, PDFs and unselected photos remain private. Pending OP20, even Admin receives 404 on another user's private download.

OP19 remains open. The provisional default is `PUBLISHED`. Setting `REVIEW_PUBLICATION_POLICY=SUBMITTED` keeps new submissions out of public results. Admin hide and restore use the existing moderation endpoint. This change adds no deletion endpoint.

OP08 remains open for retention, orphan cleanup and repeat visits. Uploads currently accept up to 5 MiB per file. Image decoding limits each side to 4096 pixels, total pixels to 16,777,216 and raw PNG scanlines to 32 MiB. Images are re-encoded asynchronously before local storage.

## Observed results

The PostgreSQL 18 run used disposable databases. Both `apps/api/test/reviews.spec.ts` and `apps/api/test/reviews-http.spec.ts` passed. The web tests used mocked HTTP responses in `Reviews.spec.tsx` and `ReviewSummaryPanel.spec.tsx`.

| Scenario | Result | Observation |
| --- | --- | --- |
| US017-AC01 | Pass | The API stored text and a rating without an Activity or proof. |
| US017-AC02 | Pass | Both omitted and empty evidence arrays returned 201. |
| US017-AC03 | Pass | Foreign, incomplete and wrong-record attachments were rejected. |
| US017-AC04 | Pass | Oversized, unsupported and corrupt files failed validation. A compressed PNG above the raw limit returned 400. The live form submitted text after upload failure. |
| US017-AC05 | Pass | Anonymous writes and out-of-range or fractional ratings failed. |
| US017-AC06 | Pass | Concurrent retries with attachments returned one review ID. A changed payload conflicted. |
| US017-AC07 | Pass | Confirmation showed submission and publication separately. The public response lacked a verification badge. |
| US017-AC08 | Pass | Private files stayed out of public results and summary inputs. JPEG, PNG and WebP re-encoding stripped EXIF. Both upload URL variants used the same account and IP quotas. |
| US017-AC09 | Pass | Signed-in Explore opened place details and contact links without API writes. Itinerary activity creation worked without a review. |
| US017-AC10 | Pass | Empty text and a preview slug were rejected. |
| US018-AC01 | Pass | Both attachment-free reviews appeared with count 2 and mean 4.5. |
| US018-AC02 | Pass | The UI displayed the mean and count. Explore loaded one list automatically and focused the source review from a summary. |
| US018-AC03 | Pass | Submitted, rejected and hidden rows were excluded. |
| US018-AC04 | Pass | The selected photo returned 200 without the source metadata marker. The unselected photo and receipt remained private. |
| US018-AC05 | Pass | An unavailable record returned 404. A removed fixture was excluded. Admin hide refreshed the public list and summary. |
| US018-AC06 | Pass | Hiding the 5 left count 1 and mean 4. |
| US018-AC07 | Pass | With one removed fixture and the last public review hidden, the count was 0 and the mean was null. |
| US018-AC08 | Pass | Restoring the 5 returned count 2 and mean 4.5 with a new summary version. |

## Repository checks

- `npm run verify` (Exit0) passed with 316 API tests and 93 web tests, zero skips and two existing map lint warnings.
- `npm run build`, `npm run db:check`, two consecutive `npm run db:migrate` calls and `npm run db:seed` passed. PostgreSQL rejected unknown publication states and public photos with null or PDF formats.
- `npm run format:check` passed on the staged LF checkout. The Windows working tree reported line-ending differences.
- `python tools/test_validate_docs.py` passed all four tests.
- `npm run test:e2e` passed 40 browser tests. Two pre-existing discovery cases marked `fixme` were skipped. In a separate run with those markers disabled in a temporary copy, anonymous API denial passed. The other case expected HTTP 404 for `/discover` and received 200. The active guest-access test confirmed the login screen appeared and no guest link was shown.


## PR #92 follow-up (1 January 2027)

US018-AC09 passed on Windows with Node 22.22.3 and PostgreSQL 18.6, using the local changes on top of `57e8895` and `origin/main` at `61d32cd`.

- The destination, review and summary Vitest suites passed 29 tests. The active lookup, list, summary and submission each invoked the session-expiry handler on HTTP 401. The lookup tests also cover cancellation, retry and unsafe matches.
- Chromium passed the seeded Hoi An and navigation cases in `tests/browser/create-trip.spec.ts`. The shared importer loaded `curated:hoi-an-old-town` into the isolated browser database. The real review endpoint returned HTTP 200 for its UUID and the UI showed zero public reviews. Revoking the session before submission produced HTTP 401 and the sign-in screen. No catalog or review requests were intercepted in this journey.

## Issue #89 regression (30 December 2026)

Windows, Node 22.22.3, local PostgreSQL 18.6. Source build SHA-256: `f766fa8746c5810127a26d99bcb34637b606fc25904a2c25ffb279c33833ccb9`.

| Scenario | Outcome | Evidence |
|---|---|---|
| US018-AC09 | Pass | DestinationReviews.spec.tsx and Reviews.spec.tsx passed 17 tests including ambiguous results, aborted lookup and retry. Chromium create-trip.spec.ts passed with catalog and review fixtures, opening the optional review form from Hoi An. |
