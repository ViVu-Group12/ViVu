# ViVu Project Constitution

## I. Specify Behavior Before Implementation

Every story spec under `specs/<feature>/us-xxx-<story>/` must include one user
story, its priority, independently verifiable
Given/When/Then scenarios and stable requirement references. Link tasks and tests
to stories; update documentation when approved behavior changes.

## II. Enforce Access at the Server

System roles and Trip permissions are separate. Check principal, role, ownership,
active membership and parent-child resource relationships on every private action.
Hiding a button does not protect data.

## III. Preserve Business Invariants

No unauthorized planning writes, unsupported evidence claims or inconsistent financial allocation. Use database constraints and transactions with
consistent locking and meaningful conflict handling.

## IV. Deliver a Working Increment Each Sprint

Demonstrate a persistent UI–API–database flow. Keep manual planning, exact VND splitting, source-backed discovery/contact and review summaries within the current scope boundary. Avoid scope
expansion that displaces correctness or regression testing.

## V. Verify According to Risk

Require real-database transaction/rollback tests, negative permission tests, deterministic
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

Branch naming and Git workflow follow [AGENTS.md](../../AGENTS.md). Branch names
must not contain codex. Native Spec Kit tooling is not implied by this structure.

## VII. Keep Travel Decisions With the User

Users choose the places and activities themselves. LLM assistance may suggest an order or a reasonable route only within that explicit selection. It must not choose new destinations, add or remove activities, generate a whole Trip from a free-form prompt, or save changes without an authorized user's explicit confirmation. Manual planning remains fully usable when assistance is unavailable.

Treat model output as untrusted structured input. Validate selection equality,
resource permissions and day version before applying any confirmed order.


## VIII. Respect Current Scope and Evidence

Provider profile/service management and Admin approval/moderation are active under US022-US027. Internal Booking/Slot/checkout/payment remain withdrawn. Natural-language discovery and review summaries are separate read-only LLM uses; user selection remains required for itinerary changes. Follow the current scope amendment, preserve explicit evidence uncertainty and distinguish active, withdrawn and blocked stories in acceptance reporting.


Review participation is optional. Authenticated Travelers may submit valid review text and a rating for an available discovery record without a receipt/invoice, photo, booking or matching itinerary Activity. Optional attachments remain private and must be owned, completed and record-bound when supplied. Attachment presence does not determine public rating or summary eligibility and does not establish authenticity. Summary citations refer to authorized source review text, not private supporting uploads. See the [scope authority](../../specs/_shared/business/scope-update.md) and [US017](../../specs/review-rating/us-017-submit-review/spec.md).
