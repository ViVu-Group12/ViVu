# Issue 56 implementation and integration

The signed-in catalog detail provides on-demand summaries for persisted records. Goong and synthetic demo details do not trigger generation. The API route is GET /api/v1/discovery/{recordId}/review-summary. The database limiter allows five requests per account and twenty per IP per minute, including cache hits. Responses include Retry-After when throttled.

## Evidence and generation

The PostgreSQL adapter reads eligible catalog records with a safe source URL and only PUBLISHED reviews under repeatable read. It includes dates and evidence versions, plus review_set_versions when installed. Each cached or generated response is checked against a new snapshot. Missing review storage returns 503. Hidden or unavailable records return 404. No eligible reviews returns NO_REVIEWS.

The server selects at most 24 distinct eligible reviews of up to 2,000 characters each and discloses coverage. The model sees numbered sentences with ephemeral IDs. The server reconstructs exact quotes from validated ranges and preserves full original context and dates. Notable reports retain the attributed words. A second structured request checks the prose against its cited reviews. This check is probabilistic. Neither request includes attachments or account identifiers. Failed validation returns 503 and the log contains only diagnostic categories. Cache and in-flight deduplication are process-local.

## Dependencies and checks

PR #72 owns review storage and GET /api/discovery/{recordId}/reviews for independent original access. That reader must accept catalog UUIDs when integrated. PR #68 owns the review-set counter. Neither migration is duplicated here. The PostgreSQL tests supply the consumed columns while those PRs remain separate.

Set TEST_DATABASE_URL to a local test database ending in _test and run npm test -w @vivu/api -- review-summary. The opt-in VIVU_LIVE_SUMMARY_TEST=1 runs the synthetic HTTP acceptance case against OpenAI using OPENAI_API_KEY and VIVU_REVIEW_SUMMARY_MODEL or OPENAI_MODEL. A fresh generation uses two paid requests. Keep the flag off for ordinary CI. Re-run acceptance with the upstream submission and moderation flows after integration.
