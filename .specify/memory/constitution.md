# ViVu Project Constitution

## I. Specify Behavior Before Implementation

Every feature spec must include user stories, priorities, independently verifiable
Given/When/Then scenarios and stable requirement references. Link tasks and tests
to stories; update documentation when approved behavior changes.

## II. Enforce Access at the Server

System roles and Trip permissions are separate. Check principal, role, ownership,
active membership and parent-child resource relationships on every private action.
Hiding a button does not protect data.

## III. Preserve Business Invariants

No overbooking, duplicate verified review, invalid terminal-state transition or
inconsistent financial allocation. Use database constraints and transactions with
consistent locking and meaningful conflict handling.

## IV. Deliver a Working Increment Each Sprint

Demonstrate a persistent UI–API–database flow. Keep simulated checkout, equal VND
splitting and optional dashboards within the source release boundary. Avoid scope
expansion that displaces correctness or regression testing.

## V. Verify According to Risk

Require real-database race/rollback tests, negative permission tests, deterministic
financial checks and integrated journeys. A test plan is not a passing report.
Record actual commit, environment and outcomes before marking work done.

## VI. Make Delivery Reproducible

Provide incremental migrations, repeatable seeds, configuration placeholders,
startup instructions, CI and backup/recovery guidance. Never commit secrets or
claim deployment without evidence.

## Governance

PO/BA confirms business choices and Tech Lead/team confirms technical choices.
Proposals remain unapproved until the actual owner/date is recorded. Changes must
update global BR/FR, feature stories, contracts, models and affected tests together.

Branch naming and Git workflow follow [AGENT.md](../../AGENT.md). Branch names
must not contain codex. Native Spec Kit tooling is not implied by this structure.
