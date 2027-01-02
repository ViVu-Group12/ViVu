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
- **US019-AC10:** Given an existing Explore search, when I ask a question, clarify, select a map preview or close chat, then the search stays unchanged. When I choose View in Recommended, then Explore applies the chosen reply immediately without a preview, rollback or extra confirmation control.
- **US019-AC11:** Given an applied reply, when I edit Explore filters and ask a follow-up, then the request carries those edits and the response updates Explore without another click. Closing chat preserves the search.
- **US019-AC12:** Given a linked search, when I start a new conversation, then chat becomes independent and the applied Explore search stays intact. A new home search or a change of traveler or trip also ends synchronization.

- **US019-AC13:** Given a café search in Hà Nội excluding milk, when I refine it with “rẻ hơn” or “gần Hồ Tây”, then the search retains milk and other resolved constraints. When I instead make a self-contained request such as “quán cafe ở Hanoi” or change to a hotel search in another city, then the assistant asks in chat whether to keep the prior exclusions before showing new matches.
- **US019-AC14:** Given a pending carry-over question, when I answer in the existing composer, then an explicit yes keeps the listed exclusions and an explicit no starts the requested search without those prior exclusions. Ambiguous replies do not relax constraints. Only the named exclusions are affected. New exclusions in the request still apply and older history must not reinstate removed filters.

- **US019-AC15:** Given an open or minimized Trip Assistant, when I switch between Recommended and Itinerary for the same trip, then its visibility stays unchanged. When I switch to another traveler section, then chat minimizes to an icon. Reopening it restores the conversation and unsent text for the same account and trip, including replies received while minimized.

## Scope and Requirements

See [current scope](../../_shared/business/scope-update.md), FR28 / BR33-BR34. This story does not authorize itinerary mutation or internal booking.

Experience interests influence ranking and grouping. Explicit type filters and hard constraints determine eligibility. A broad interest is not a factual attribute of a venue. Public information, clarification, mixed results, insufficient evidence, out-of-scope requests and provider failure have distinct response states. Real-time routing and order changes belong to their own planning workflows.

## Conversation boundaries

Distinguish a self-contained new discovery request from a refinement or a clarification answer. A new search starts without unrelated prior search criteria. An interpretation alone cannot authorize dropping an allergy exclusion. Ask about prior exclusions in Vietnamese or English using the existing question and reply flow, without extra controls. While awaiting confirmation, preserve the applied Explore search. Resume the pending query after confirmation, keeping visible chat history separate from the new search context. Apply the existing synchronization rules to the completed reply. A decision applies to this search, not to a traveler profile.

## Authentication prerequisite

A valid signed-in session is required for natural-language discovery, clarification follow-ups, public-information lookup and structured-filter fallback. Check the session on the server before any provider or LLM request. Apply IP request limits in addition to session checks. On session expiry, stop the request and require sign-in again. Public-source information does not grant anonymous feature access.

## Shared Explore filters and results

Explore owns the only editable filter panel for Trip Assistant. Chat shows interpreted criteria and results without an editable form. Before applying a reply, carry forward the conversation's resolved choices and inherit explicit allergen exclusions from Explore. Do not import unrelated manual criteria into a new conversation or apply chat history to Explore on reload.

View in Recommended opens the Explore results list with the selected reply's filters, provenance and uncertainty. Selecting another reply applies that reply directly. Preserve explicit exclusions and prevent stale replies from bypassing them. Never apply a reply if navigation is cancelled.

Use the same Explore controls for manual and assistant searches. Manual edits refine the active search without requiring an LLM. While linked the next natural-language request carries the edited choices. Preserve hard constraints unless explicitly changed by the user. Clarification retains already resolved choices. Keep synchronization scoped to the signed-in traveler and trip.

Keep the existing catalog and live lookup source boundaries explicit. A live result does not imply that it was saved to the catalog or establish unsupported price, rating or allergy evidence. Prevent an older response from overwriting filters or results after a later request or user edit. Show which filters produced the active results, reset pagination on a new applied search, and deduplicate the same identified place across source results. An interpretation failure retains the editable filters and manual search; it cannot silently clear constraints or label stale results as results of the failed request.

Verification must cover independent chat, explicit application, new conversation, a follow-up populating visible controls, editing those controls and searching manually, preserving exclusions in a follow-up, clarification without losing resolved choices, out-of-order responses and unavailable AI with working manual search. All application acceptance for this integration remains Not Run.
