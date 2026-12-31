# Natural-language discovery implementation

See the [US019 story](us-019-natural-language-discovery/spec.md), [technical plan](us-019-natural-language-discovery/plan.md), [API contract](contracts/openapi.json) and [provider research](research.md).

## Local configuration

Follow the [application setup](../../IMPLEMENTATION.md). Put credentials in the ignored root `.env`. `OPENAI_API_KEY` enables natural-language interpretation, `OPENAI_MODEL` sets the model, and `VIVU_DISCOVERY_OPENAI_WEB_SEARCH=1` opts in to public web lookup. `VIVU_DISCOVERY_GOOGLE_PLACES_KEY` optionally expands catalog results. `VITE_GOOGLE_MAPS_EMBED_KEY` is optional and must be a separate browser-restricted key. The existing Goong map retains its own configuration.

Signed-in travelers can open **Trip Assistant** across tabs. Recommended and Itinerary share visibility. Switching sections minimizes the panel to an icon while keeping the conversation, draft and any pending reply in the same account and trip. Chat remains independent until **View in Recommended** applies a reply in Explore. The existing Explore filters and subsequent chat then share one search. New conversation ends synchronization. A self-contained request with prior exclusions can prompt for confirmation in chat. Only an explicit negative answer drops the named exclusions. Opening a suggestion in Itinerary creates an unsaved draft after permission and discard checks. Manual catalog search remains usable with provider keys unset. Search uses the existing same-origin API proxy and JSON request middleware. The signed-in discovery API uses the shared database-backed IP limiter before calling providers. There is no discovery migration.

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

The arrows between web and Places describe alternative paths within a turn. Each source is visited at most once by the orchestrator. A turn may use one interpretation request, one hosted web lookup with up to two tool calls, one optional term extraction from cited findings, and a batch of up to three Places text queries. When sources are missing, one optional direct answer is limited to general travel advice such as packing or seasonal planning. The UI retains lookup warnings and identifies unverified guidance. The fallback excludes live facts, allergy context, URLs and contact data. All outbound calls have timeouts. Model responses and provider results are validated at their adapter boundaries.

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

React submits the current question, up to three recent user messages truncated to the contract limit, and nonempty visible filters from the first turn onward. An explicitly selected Trip destination can provide the area. Selected curated place IDs are resolved on the server before any focus is sent to OpenAI. Google Places result records stay out of model context and are kept in transient UI state.

## Search, map and planner boundaries

- `POST /api/discovery/search` accepts natural or manual input. Its response contains `interpretedFilters`, result items, warnings, and typed `answer`, `sources`, `places`, `question` and `notice` blocks. Clarification is a normal HTTP 200 reply. Invalid input returns 400. A required dependency failure returns 503 with usable filters and a notice.
- Experience interests influence grouping and ranking. Explicit place types, area, budget and known allergen conflicts are enforced in the server search. A retrieved venue is an unverified candidate when required evidence is missing. The starter catalog includes known and unknown food evidence to exercise these states.
- The Explore screen keeps its existing Goong map and itinerary navigation. Discovery result cards have a separate selected-place preview with optional Google Maps Embed and keyless Maps URLs. There is no in-app route computation in US019.
- Search and model tools have no access to Trip writes. The traveler can copy the selected search area into the existing form and explicitly save with the existing Trip flow. Activity ordering and route proposals against selected activities remain owned by US007 and issue #35. The current branch does not expose an itinerary-write tool.
- The browser keeps up to 40 chat turns (15 on quota retry), a draft of up to 500 characters and interpreted filters including exclusions in tab-scoped sessionStorage per account and trip. Reload restores chat context without applying it to Explore. New conversation clears the current chat. Sign-out or session expiry clears that account’s chats. Discovery writes no chat history or allergy profile to the server database. OpenAI requests use `store: false`; production privacy, provider terms, limits, and data ownership still need deployment review.

See [acceptance evidence](acceptance-evidence.md) for dated verification and remaining checks.
