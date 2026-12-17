# US019 Search using natural language

See the [acceptance evidence](../acceptance-evidence.md) for verification on identified builds.

## User Story and Acceptance Scenarios

### US019 - Search using natural language (Priority: P1)

As a signed-in Traveler unfamiliar with a destination, I want to describe the experience, information or places I am looking for, so that I can compare source-backed options and choose what to do next.

**Independent verification:** Exercise each scenario with seeded source-backed records and failure cases.

- **US019-AC01:** Given a regional-specialty request with an explicit allergen exclusion, when I submit the query, then interpreted region and allergy filters are displayed and known conflicting records are excluded.
- **US019-AC02:** Given missing ingredient or cross-contact evidence, when results are displayed, then unknown information is labeled and no allergy-safe guarantee is shown.
- **US019-AC03:** Given an ambiguous allergy constraint, when interpretation is uncertain, then the interface requests clarification without silently relaxing the constraint.
- **US019-AC04:** Given no evidence-backed matches, when I search, then an empty or unknown result is explained without invented matches.
- **US019-AC05:** Given invalid model filters or IDs or injected catalog instructions, when the server validates output, then invalid output is rejected and no itinerary mutation occurs.
- **US019-AC06:** Given an unavailable LLM, when I use structured filters, then manual discovery remains available.
- **US019-AC07:** Given a broad experience goal with a known search area, when I ask what to do, then I receive relevant groups of candidate places and editable filters without needing to choose a place type upfront.
- **US019-AC08:** Given that the cuisine origin and the area to search may differ, when the request leaves the area materially ambiguous, then I see a focused question and retain the interpretation already resolved. Given a clear region and a missing public fact, then discovery can look up that fact with evidence.
- **US019-AC09:** Given a geographic result I choose, when I open it on the map or use its search area in the Trip form, then I can inspect the place or edit the unsaved form. No discovery action saves or changes an itinerary.
- **US019-AC10:** Given a signed-in Traveler in Explore, when I send a message in English or Vietnamese, then the assistant shows my message and its reply in a scrollable conversation with a composer, pending feedback, clickable sources when available and a new chat action. Minimize and reopen preserve the conversation. Filters and place cards appear only in Explore.
- **US019-AC11:** Given “I want to find a restaurant in Da Nang for people who allergy to crab”, when interpretation succeeds, then Explore opens its current panel, selects Restaurant, shows Đà Nẵng in Search places and Region, activates Shellfish allergy and refreshes the list and map without another submit. Retain the specific crab exclusion, explain the broader category and disclose unknown ingredients and cross-contact. Apply the same category mapping to shrimp.
- **US019-AC12:** Given an applied place search, when I ask for a different price or area, then update those values and carry forward unchanged constraints including manual edits. A public information answer leaves the existing filters, results and pins in place. A displayed city alone must not become a keyword in a follow-up.

## Scope and Requirements

See [current scope](../../_shared/business/scope-update.md), FR28 / BR33-BR34. This story does not authorize itinerary mutation or internal booking.

Experience interests influence ranking and grouping. Explicit type filters and hard constraints determine eligibility. A broad interest is not a factual attribute of a venue. Public information, clarification, mixed results, insufficient evidence, out-of-scope requests and provider failure have distinct response states. Real-time routing and order changes belong to their own planning workflows.

## Authentication prerequisite

A valid signed-in session is required for natural-language discovery, clarification follow-ups, public-information lookup and structured-filter fallback. Check the session on the server before any provider or LLM request. Apply IP request limits in addition to session checks. On session expiry, stop the request and require sign-in again. Public-source information does not grant anonymous feature access.

## Shared Explore filters and results

Natural-language search and manual catalog search use one editable filter state and one active results list in Explore. On a valid interpreted response, populate the same controls used for manual search. Display returned places in the shared results panel with provenance and uncertainty. The assistant may explain its interpretation or ask a clarification question alongside those results.

Users can edit the populated controls and submit a manual search. The next natural-language request carries the current explicit filter choices; it must preserve hard constraints unless the user explicitly changes them. Clarification retains already resolved choices. Manual submission uses the shared retrieval and eligibility rules without requiring an LLM.

Keep the existing catalog and live lookup source boundaries explicit. A live result does not imply that it was saved to the catalog or establish unsupported price, rating or allergy evidence. Prevent an older response from overwriting filters or results after a later request or user edit. Show which filters produced the active results, reset pagination on a new applied search, and deduplicate the same identified place across source results. An interpretation failure retains the editable filters and manual search; it cannot silently clear constraints or label stale results as results of the failed request.

Verification must cover an AI query populating visible controls, editing those controls and searching manually, preserving exclusions in a follow-up, clarification without losing resolved choices, out-of-order responses and unavailable AI with working manual search. All application acceptance for this integration remains Not Run.
