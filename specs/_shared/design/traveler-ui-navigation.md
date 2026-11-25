# Traveler UI navigation

Frontend follow-up to [issue #2](https://github.com/VuxLaan156/ViVu/issues/2), on
`feat/2-traveler-ui-navigation`, based on local Create Trip UI commit `4e68e1e`.
The user requested clickable Figma buttons and clarified that Sprint 3 and later
features should display an in-progress message. No remote push is claimed.

## Interaction source

Figma Concept A in [ViVu UI/UX](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design):
A1 Home (`43:179`), A2 Explore (`38:154`), A7 place detail (`55:482`), A8 My Trips
(`55:633`), A10 Destinations (`70:786`), A12 profile (`71:671`) and A13 Create Group
(`108:536`). Prototype reactions were read directly, including destination IDs.
Original photos, map layers, icons and the assistant illustration are local assets.

| Control | Result |
| --- | --- |
| ViVu brand | Home with destination search and featured places |
| Explore | Map view, searchable design examples, zoom/reset and assistant panel |
| Destinations | Region/query filters and six Figma destination examples |
| Details | Selected destination detail; browser Back returns to the previous screen |
| Profile name/avatar | Real account details and travel preferences layout |
| Account chevron | Account menu with profile and real sign-out |
| Travel Planner / View My Trips | Current user's saved Trip cards |
| Plan New Trip | Existing Create Travel Group form |
| Start Blank / Create Group | Existing real Trip creation API |
| Open Map | Explore map with that Trip selected; Itinerary tab opens its real schedule |
| Add to Trip / Add to Day 1 | Unsaved activity draft in a saved itinerary; user confirms times and Save |
| Save Draft | Per-account, browser-session Trip draft, then My Trips |
| Group, invites, import, expenses, saved places, reviews, preferences | Named in-progress dialog, planned for Sprint 3 |
| Assistant, verified venue contact | Named in-progress dialog for the unfinished Sprint 2 integration |

The existing account-verification flow remains authoritative. This increment
does not replace authentication with Figma prototype shortcuts, configure Google
sign-in, or add Provider/Booking/payment behavior.

## Honest previews and real data

The current sprint issues identify discovery/AI integration as Sprint 2
([#31](https://github.com/VuxLaan156/ViVu/issues/31),
[#33](https://github.com/VuxLaan156/ViVu/issues/33),
[#34](https://github.com/VuxLaan156/ViVu/issues/34)). The discovery pages are
explicitly labeled Figma design previews. Example prices, ratings, locations and
assistant copy are illustrative, not live/verified venue or allergy evidence.
No contact number, AI result or review submission is fabricated. Live catalog,
source-backed contacts and model integration remain the work of those issues.

Existing Trips, membership summaries, account identity and saved activities use
the real API. Collaboration, finance, invitation, import and preference controls
display feedback without writing those entities or sending email. Loading,
pending-save and permission restrictions can still disable guarded actions.

New Trip forms default to **Start Blank**, so their primary **Create Group**
action saves a Trip immediately after validation. **My Plans** is an explicit
optional choice: its combined create/import action still displays the unfinished
import message. Switching tabs preserves entered Trip details.

New-place actions open an editable activity draft rather than silently changing
an itinerary. The existing server authorization/version/overlap checks still run
when the user chooses Save. Browser history and header navigation share the
unsaved-activity and pending-save guard. Explicitly changing Trips clears the
previous suggestion so drafts cannot transfer to another Trip.

## Drafts and accessibility

Save Draft stores only name, destination, dates and timezone in sessionStorage,
keyed by authenticated user ID and, for edits, Trip ID. It does not create a Trip,
send invitations or promise cross-device persistence. New drafts restore from
Plan New Trip; edit drafts restore through that Trip's Edit menu. Successful
server saves clear the corresponding draft. Storage failures leave entered details
visible and display an error.

In-progress dialogs expose their feature name and planned sprint, trap keyboard
focus, close with Escape/backdrop/close/Got it, restore focus to the invoker and
preserve underlying form input. Background scrolling is locked while open.

## Verification

New web tests cover real profile identity, destination filtering/details, enabled
future-feature controls, feedback/focus restoration, failed-draft preservation and
account-scoped browser drafts. Five targeted Edge browser cases passed during
implementation. The browser suite also covers reload, real create/edit/Open Map,
native Back and header draft guards, map controls, phone overflow and sign-out.

Tests use isolated PostgreSQL 18 on port 55434 and preview mail. The development
database on port 55433 and the user's saved trips are preserved. Screenshot
artifacts are under `test-results/buttons-*.png`; local logs use
`.local/buttons-*.log`.

Final local evidence, 25 November 2026 (Asia/Saigon):

- `npm run verify`: documentation checks, lint, both workspace typechecks,
  127 API tests and 14 web tests passed.
- Full Edge regression: 27 browser tests passed, including native Back and header
  draft guards, single-entry detail history, the selected-Trip Open Map flow,
  browser drafts and all existing account/itinerary scenarios.
- Production builds and `git diff --check` passed. Desktop and phone screenshots
  were inspected against the referenced Figma screens.
- Independent review found the native-history guard and duplicate detail-history
  entry issues. Both were fixed, covered by browser assertions and re-reviewed
  with no remaining actionable findings.

Remote CI is Not Run. Discovery source integration, real AI, collaboration,
reviews and finance implementation are not claimed complete.
