# US019 Tasks

- [ ] T001 [US019] Implement typed interpretations and editable manual filters, with deterministic evidence checks (AC01–AC03, AC05–AC06).
- [ ] T002 [US019] Implement interest grouping, public knowledge lookup, clarification and recoverable provider failure (AC04, AC07–AC08).
- [ ] T003 [US019] Connect the search box, result cards, map selection and unsaved Trip draft (AC09). Record verification separately from the extraction benchmark.

See [acceptance evidence](../acceptance-evidence.md) for execution status. Live map-provider validation and production setup remain pending.

- [ ] T004 [US019] Require a valid session before discovery processing and verify missing, invalid, expired and revoked sessions return 401 without LLM/provider calls; verify sign-in and session-expiry UI behavior.

- [ ] T005 [US019] Integrate interpreted and manual filters with one Explore results list; verify user edits, follow-ups, clarification, stale-response protection and LLM-outage fallback.

- [ ] T006 [US019] Verify that retrying a failed follow-up respects the last explicit exclusion decision (AC13–AC14) and that navigating between sections minimizes chat without losing messages or drafts (AC15, #83).
