# Current Product Scope Amendment

User-directed scope update, 21 November 2026. This document overrides conflicting earlier requirements, stories, contracts, data models, diagrams and sprint assumptions. Earlier files are retained for traceability, not implementation authority for removed behavior.

## Active product

ViVu helps Travelers discover destinations, regional foods, restaurants and hotels, build private itineraries, collaborate and track shared expenses. Public signup assigns Traveler. The 5 December 2026 amendment below adds Provider profiles/services and Admin approval/moderation under US022-US027. That amendment supersedes earlier no-Provider statements; internal booking remains excluded.

## Discovery and LLM assistance

FR28: Accept natural-language discovery requests for local information and source-backed travel options. Interpret search region, cuisine origin, experience interests, explicit place types, budget, preferences and allergy exclusions separately. Suggest grouped options for broad interests, look up missing public facts, and ask when only the user can resolve material ambiguity. Users can correct visible structured filters and use ordinary filters without an LLM. Opening a place on the map or copying a chosen area into an unsaved Trip form is a user action.

BR33: Dietary preferences and allergy exclusions are different constraints. Exclude known allergen matches; missing ingredient or cross-contact information must be labeled unknown, never represented as verified safe. If necessary information is missing, ask for clarification or show that no verified match is available. Never invent ingredient evidence, venues, contact details or guarantees of allergy safety. Display source and freshness information when available and prompt users to confirm preparation and cross-contact with the establishment.

BR34: Treat model output and catalog text as untrusted. Validate filter schema and retrieved IDs, enforce hard exclusions outside the model, and never silently relax allergy constraints. Search does not create or change an itinerary. Existing US007 confirmed ordering remains separate and available.

## External contact instead of booking

FR29 / BR35: Hotel and restaurant details expose a validated external website URL and/or telephone number. Users open the website or initiate a call themselves. A click is not a reservation or proof of service use. Missing contacts are shown as unavailable; contacts are never fabricated. Permit only http/https website destinations and validated telephone actions, with clear external navigation.

No internal Booking or Slot, inventory allocation, checkout (including simulation), payment, cancellation, completion, booking status or booking confirmation is part of the active product. ViVu does not promise prices or availability on external sites. Do not add external-booking tracking merely to replace internal booking.

## Consequences for existing specifications

| Existing scope | Current disposition |
|---|---|
| US001-US002 | Retain accounts/sessions; keep public registration Traveler-only; Provider is granted server-side under the later US025 amendment. |
| US003-US006 | Retain manual Trip/Activity management; remove assumptions about independent Booking records. |
| US007 | Retain selected-activity ordering with explicit confirmation; it no longer defines the full LLM scope. |
| US008 | Provider catalog publication and Slot management withdrawn. Catalog provenance, curation and ingestion ownership remain open. |
| US009 | Retain discovery; replace Service/Slot-centric assumptions with destination, food and establishment records. Extend via US019. |
| US010-US012 | Withdraw internal booking stories; external contact is specified separately as US020. |
| US013-US016 | Retain collaboration and budget/expense behavior. |
| US017-US018 | Active reviews with optional attachments and eligible public ratings. No evidence, booking or itinerary Activity is required; publication details remain open. |

US008 and US010-US012 are historical only. Their API contracts and models must not be implemented. Old Booking-dependent review APIs remain superseded; the active review contract uses discovery record IDs and optional attachments. Remaining legacy contracts are migration inputs and are not scope-compliant where they retain withdrawn Booking/Slot behavior. New Provider scope is specified separately under US022-US027, without restoring legacy contracts. No delivery estimate from removed work transfers automatically to replacement stories.

## Data and architecture direction

Discovery records need stable ID, kind (destination, food, restaurant, hotel), name, region, optional indicative price, external URL/phone, provenance and update time. Food evidence needs known ingredients/allergens and separate ingredient/cross-contact knowledge states. Unknown is not false. Connect foods to establishments only where evidence supports the relationship. Do not persist a health profile as an incidental side effect of search; persistent preferences require a separate retention decision.

Use an LLM query interpreter followed by schema validation and deterministic retrieval/filtering, then a source-backed result renderer. External contact requires no reservation service or reservation database. Existing trip permissions and expense invariants remain.

## Open decisions and verification

Catalog data source, curation responsibility, evidence freshness, supported allergy vocabulary, model vendor/cost/latency, search-query retention, review publication/evidence handling and revised sprint estimates remain open. No completed implementation or passing application tests are claimed.

Verify regional food queries with known allergen conflicts, missing ingredients, unknown cross-contact, no matches, ambiguous input, prompt injection, invalid model IDs and LLM outage. Verify website/call actions, missing contacts, unsafe URL schemes and absence of booking writes. Trace new tests to US019 and US020.

## AI review summarization and consequential reports

User-directed addition, 21 November 2026.

FR30: Summarize available authorized reviews into an overview and common pros/cons, with a prominent separate section for consequential reports. See [US021](../../review-summarization/us-021-summarize-highlight-reviews/spec.md). Review summarization and optional review authoring are active; the old booking-verified design is superseded.

BR36: Analyze mixed-sentiment clauses and preserve important minority reports regardless of high star ratings or majority praise. Example: food praised as delicious plus a rat sighting must retain both the food praise and a prominent hygiene report. Relevant categories include hygiene, allergens, foodborne-illness reports, personal safety and serious fraud. Do not claim every report will be detected without validation evidence.

BR37: Attribute reports to reviewers, link their original evidence and show review dates when known. Do not turn allegations into verified facts, imply recurrence from one report or erase conflicting evidence. Do not infer allergen safety from positive reviews. Display distinct analyzed review counts and coverage; never claim unseen reviews were analyzed.

BR38: Validate source IDs and excerpt fidelity, reject unsupported generated content, treat review instructions as untrusted, and invalidate summaries after evidence changes. Preserve original-review access on model failure and show explicit unavailable/no-review states. Review-source authorization, collection, moderation and thresholds remain open; no Booking or verified-purchase dependency is introduced. The later Provider amendment governs ownership/publication, not evidence authenticity.


### Clarification: importance is independent of sentiment

FR30 and BR36 apply symmetrically across aspects: highlight important positive details within negative reviews as well as important negative details within positive reviews. Safety is one relevant aspect, not the scope boundary. For example, a hotel review criticizing noise may still contain a significant report about excellent wheelchair access or exceptional staff assistance; preserve and highlight that positive detail when decision-relevant without erasing the criticism.

Importance is assessed per detail through practical impact, specificity, source support and explicit user preferences when available. It is not determined solely by overall tone, stars, frequency or whether the detail concerns risk. Do not promote trivial praise simply to create an equal positive/negative split. Preserve mixed context and attribute both strengths and concerns to the original evidence. US021-AC11-AC14 specify this behavior; exact scoring weights remain undecided.


## Optional reviews and attachments

FR23 / BR25 revised: authenticated users may submit a review and rating for a discovery record with or without supporting attachments. Reviewing is optional; no receipt/invoice, photo, booking or matching itinerary Activity is required. Skipping a review leaves discovery and planning available and creates no rating. FR24 / BR26 revised: expose eligible public reviews with their average rating and distinct sample count; show unrated when no eligible review exists.

BR39: accept omitted or empty attachment lists. When attachments are supplied, reject unfinished, foreign or wrong-record attachments. Validate file content and configured limits server-side. Attachment presence does not certify authenticity or authorize a verified-purchase claim.

BR40: keep proof private to its author and explicitly authorized evidence reviewers. Public reads and AI summary inputs do not include private receipts/photos or private storage URLs by default. Separate submission from publication; refresh aggregates and invalidate summaries when review eligibility changes.

The user-confirmed requirement permits review submission without evidence; attachment presence must not determine public rating eligibility. Accepted formats/limits, text length, evidence authenticity/relevance checks, publication/moderation roles and workflow, retention/deletion and repeat-visit rules remain open implementation decisions, not an invented approval process. See [US017](../../review-rating/us-017-submit-review/spec.md) and [US018](../../review-rating/us-018-view-place-ratings/spec.md).


## Account rebuild scope, 24 November 2026

The user reconfirmed registration/password login, Gmail email verification and Google
sign-in. Password accounts require mailbox verification before login. Public account
creation assigns Traveler; Google identities use stable provider subject and cannot
automatically link or verify a matching password account. Account roles remain separate
from Trip permissions. See [approved account design](../../user-management/rebuild-design.md).
This does not change new main's optional review evidence policy or Trip CRUD semantics.

Email-first signup revision, user approved 24 November 2026: request email code before
collecting name/password. Verification creates only a ten-minute single-use HttpOnly
signup proof. Final registration atomically consumes it and creates the verified
Traveler; no automatic login. No User/password exists before the final step. Existing
credentials cannot be activated or replaced through signup. This supersedes earlier
pending-account creation descriptions; other approved limits and Google policy remain.

## Provider/Admin Sprint 3 amendment, 5 December 2026

The user explicitly confirmed Provider profile/service management, Admin Provider approval/content moderation and corresponding user stories, then requested repository/spec-kit synchronization under [issue #37](https://github.com/VuxLaan156/ViVu/issues/37). This supersedes the issue's older no-Provider boundary. It approves this product scope, not story estimates, delivered functionality or passing tests.

- FR31 / US022: authenticated applicants manage an owned Provider business profile.
- FR32 / US023: Providers manage owned service listings integrated with the catalog. The Provider profile includes its address and a service section with each listing's address, restaurant menu with per-item VND prices or hotel indicative nightly price, and optional photos.
- FR33 / US024: owners submit valid profiles/listings and see status/rejection reasons; changes require reapproval.
- FR34 / US025: only Admin approves/rejects pending Provider applications, with version checks and auditable server-controlled Provider grant.
- FR35 / US026: only Admin approves/rejects services and hides/restores eligible published listings.
- FR36 / US027: only Admin hides/restores public reviews with reasons; rating counts/means and summary evidence reflect current visibility.

BR41: public registration remains Traveler-only and rejects role injection. Provider access comes from ownership and approved onboarding, never self-selected role fields. Provider retains ordinary authenticated Traveler functionality. Admin assignment remains controlled separately; neither role grants private Trip or expense access.

BR42: profile and service edits/submissions are owner-scoped. Nonowner private operations return 404. Approved content changes return to Draft; changed content is not public until reviewed again. Draft/Pending/Rejected/Archived states never bypass publication checks.

BR43: Provider-origin public records require an approved current profile, approved current listing, visible moderation state and nonarchived status. Apply the same predicate before list counts/pagination, natural-language retrieval and direct detail reads. Preserve declared provenance, update time and unknown evidence; approval does not certify safety, a purchase or availability.

BR44: Admin decisions require live role, current target version, valid state and a nonblank rejection/hide/restore reason. Lock parent before listing and commit target state, any Provider grant, append-only actor/time/target audit and eligibility changes atomically. Stale decisions return 409; failed audit writes roll back the transition.

BR45: review hide/restore atomically updates eligibility and review-set version. Ratings use only distinct eligible public reviews. Empty means unrated; stale/in-flight summaries cannot be served as current. Admin moderation grants no automatic access to private optional attachments. Restore never bypasses otherwise applicable publication eligibility.

BR46: new Provider/Admin work uses US022-US027. US008 and US010-US012 remain retired historical IDs. No Booking, availability slots, checkout, payment or reservation tracking returns. Sprint 3 remains Weeks 14-15; estimates and capacity require actual team review. See the [review/backlog](../../../docs/planning/sprint-3-backlog.md).

Draft data models/contracts propose fields, state machines and transaction boundaries. Required business fields/categories, initial review publication, evidence-reviewer provisioning, Admin provisioning and retention still require recorded owners/decisions before affected implementation. Ordinary source-curated discovery does not require a Provider account.

## Discovery authentication

US009 catalog browsing, US019 natural-language discovery and its clarification, information lookup and manual-filter fallback, and US020 establishment contact require a valid signed-in session. Anonymous requests are rejected with 401 before retrieving results or calling external services. Existing request limits apply alongside authentication.
