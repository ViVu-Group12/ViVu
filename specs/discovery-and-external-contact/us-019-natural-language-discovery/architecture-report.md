# US019 Natural-language discovery architecture and flow report

Implementation branch `feat/34-natural-language-discovery`. See the [story](spec.md), [technical plan](plan.md), [API contract](../contracts/openapi.json) and [provider research](../research.md).

## Architecture

ViVu uses a bounded, read-only discovery agent. OpenAI interprets each user turn and proposes a clarification or a tool path. NestJS validates that proposal, decides which calls are eligible, limits the number of calls, applies hard constraints, and constructs typed UI blocks. React owns conversation context, editable filters, the selected place and the hand-off to the Trip form.

```mermaid
flowchart TD
    U["React search box / editable filters"] --> C["POST /api/discovery/search"]
    C --> M{"Natural or manual"}
    M -->|Natural| I["OpenAI structured interpretation"]
    M -->|Manual| V["NestJS validation and tool routing"]
    I --> V
    V -->|Missing public fact| W["Web lookup with citations"]
    V -->|Known area and target| P["Curated catalog / optional Places"]
    W -->|Source-backed search terms| P
    P -->|Conditional public lookup| W
    V -->|Material ambiguity| R["Typed response blocks"]
    W --> R
    P --> F["Deterministic filtering and grouping"]
    F --> R
    R --> U
    U -->|Traveler selects a place| G["Map preview / external directions"]
    G -->|Traveler chooses area| T["Unsaved Trip form"]
```

The arrows between web and Places describe alternative paths within a turn. Each source is visited at most once by the orchestrator. A turn may use one interpretation request, one hosted web lookup with up to two tool calls, one optional term extraction from cited findings, and a batch of up to three Places text queries. All outbound calls have timeouts. Model responses and provider results are validated at their adapter boundaries.

## Turn and tool flow

| User turn | Interpretation and dispatch | What the traveler sees |
|---|---|---|
| “I want to eat regional specialties in Hue.” | Resolve geography and food interest. On a knowledge-first plan, look up regional dishes, extract supported terms from citations, then search for places. | Source-linked food context and candidate venues. Menu evidence remains separate. |
| “Find a cafe near the confirmed area.” | Search places first. A proposed `if_empty` web lookup runs only when the first search produced no eligible match. | Editable type and area, results or an explicit empty state. |
| “I want culture and scenery in Da Nang.” | Map interests to normalized place types for ranking and grouping. | Several paths to explore without requiring the traveler to choose an exact attraction first. |
| “Find Hai Phong food near my hotel.” | Resolve cuisine independently of the search area. If the area cannot be resolved, ask whether the user can supply it. | Local context when available, retained filters and one focused question. |
| “Is this place open tomorrow?” | A selected curated place can provide a resolvable reference. Use current public sources for the place and geographic context. | Cited findings or an explicit lack of useful sources. |
| “Actually, only cafes, and remove the budget.” | Interpret the correction using recent messages and current filters. Clear the explicitly withdrawn price limit and apply the selected type. | Revised filters and candidates, with confirmed hard restrictions retained. |
| “Get directions to this place.” | A named or selected place can be opened in Maps. The embedded map shows a single selected place when configured. | A user-clicked Maps link where origin and transport may be chosen. |

React submits the current question, up to three recent user messages truncated to the contract limit, and visible filters on follow-up turns. A selected Trip destination can provide the area. Selected curated place IDs are resolved on the server before any focus is sent to OpenAI. Google Places result records stay out of model context and are kept in transient UI state.

## Search, map and planner boundaries

- `POST /api/discovery/search` accepts natural or manual input. Its response contains `interpretedFilters`, result items, warnings, and typed `answer`, `sources`, `places`, `question` and `notice` blocks. Clarification is a normal HTTP 200 reply. Invalid input returns 400. A required dependency failure returns 503 with usable filters and a notice.
- Experience interests influence grouping and ranking. Explicit place types, area, budget and known allergen conflicts are enforced in the server search. A retrieved venue is an unverified candidate when required evidence is missing. The starter catalog includes known and unknown food evidence to exercise these states.
- Google Maps and Goong were considered separately for map display, place search and route data. This slice contains a configurable Google Places adapter, optional Maps Embed and keyless Maps URLs. Goong is a documented candidate, pending comparison of POI coverage and fields for the target cities. There is no in-app route computation in US019.
- Search and model tools have no access to Trip writes. The traveler can copy the selected search area into the existing form and explicitly save with the existing Trip flow. Activity ordering and route proposals against selected activities remain owned by US007 and issue #35. The current branch does not expose an itinerary-write tool.
- Chat is transient in the browser. The application does not persist searches or allergy preferences. OpenAI requests use `store: false`; production privacy, provider terms, limits, and data ownership still need deployment review.

## Verification scope

The regression suites exercise business rules, OpenAI request shape, both tool orders, clarification, manual fallback and the map-to-draft hand-off with controlled provider responses.

Local HTTP smoke on 2026-11-28 used Node.js 22.22.3, the branch working tree and an ignored environment file. A manual museum filter returned HTTP 200 and one catalog record. A live OpenAI interpretation of the same discovery goal returned HTTP 200 and one catalog record. A live public-knowledge question returned HTTP 200 with two linked sources. These calls used the starter catalog and did not exercise live Google Places or embedded map credentials. Real POI coverage, live accessibility/menu evidence completeness and latency remain separate checks. Issue #45 extraction benchmarking is outside this increment.

On the same working tree, `npm run build` and `npm run verify` completed on Windows with Node.js 22.22.3. Verification covered 112 documented acceptance scenarios for structure and traceability, lint, both TypeScript workspaces, 21 API tests and 2 web tests. The 10 PostgreSQL integration tests were skipped. Local verification used a Windows `python3` command shim and the matching native Rollup package; the package manifests and lockfile were unchanged.
