# Tasks for US007 Review an order for places I selected

Local API and UI verification passed for issue #35 on `feat/35-itinerary-order-preview`.
See [acceptance evidence](../acceptance-evidence.md) and `docs/issue-35-acceptance-evidence.md`.
T024 remains unchecked while OP13 live OpenAI deployment configuration is environment-supplied.

## Prerequisites

- Confirm this story's business decisions and relevant Open Points before implementation.
- Review [plan.md](plan.md), [shared data](../data-model.md) and [contract](../contracts/openapi.json).

## Story Tasks

- [ ] T024 [US007] Confirm OP13 vendor, routing inputs, limits and scheduling without restoring autonomous planning.
- [x] T025 [US007] Define day itinerary version/Activity position migration and the read-only exact-selection preview contract for FR26.
- [x] T026 [US007] Implement validated suggestion preview and version-checked explicit/manual ordering for FR27; no model write authority.
- [x] T027 [US007] Verify US007-AC01–US007-AC07 and T21–T23, including invalid output, stale version, failure and unchanged unselected Activities.

## Verification and Handover

Run every US007-AC scenario from [spec.md](spec.md), record commit/build,
environment, actual result and evidence, and review migration/regression effects.
Do not mark work complete without the project Definition of Done.

Acceptance evidence: [local results](../acceptance-evidence.md).
