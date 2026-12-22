# Discovery spec-kit verification

This change defines requirements and acceptance checks. It changes no application implementation, dependency, migration or runtime configuration.

## Required checks

- Reject anonymous, invalid, expired and revoked sessions before discovery results, contact reads, LLM calls or provider calls.
- Remove the standalone guest catalog route and entry links. Keep Destinations unchanged and use Explore for catalog discovery.
- Populate the same visible manual controls from AI interpretation. Edit them and submit manually using the changed values and the same result surface.
- Retain explicit exclusions across follow-ups and clarification. Preserve manual fallback when AI fails. Ignore responses superseded by user edits.
- Confirm a specific Goong candidate before linking a Provider listing. Rejecting all candidates creates a separate record after approval. Retry failed lookups and invalidate decisions after an address edit.
- Verify approved field precedence, missing-field Goong fallback and restoration after Provider publication is withdrawn.

Application acceptance for these requirements remains Not Run. Existing baseline tests do not prove the new requirements. The pending browser scenarios explicitly await implementation. Earlier test counts from the removed implementation merge do not establish acceptance of this spec-only branch.

## Validation of the spec-only rebuild

Local npm run verify passed on 12 December 2026 with 203 API tests and 42 web tests. API checks used an isolated PostgreSQL cluster, which was stopped after the run. Web verification used a temporary local Vite allowlist for dependency junctions; the config was restored. Documentation validation and four validator regression tests passed. Playwright discovered two pending specification scenarios; they were not executed as application acceptance. Full browser acceptance and remote CI for this rebuilt branch remain unverified.
