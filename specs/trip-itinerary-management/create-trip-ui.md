# Sprint 1 Travel Planner UI

Follow-up to [issue #8](https://github.com/VuxLaan156/ViVu/issues/8), on branch
`feat/8-create-trip-ui`. Base: local scheduling commit `d17e5a1`. This increment
connects the existing US003 creation and US004 editing/deletion APIs to the Travel
Planner screens, retaining the issue #9 daily itinerary. No remote push is claimed.

## Design and behavior

The entry screen follows Figma Concept A [A8 My Trips](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=55-633):
scenic navigation header, My Trips heading, trip tabs, account statistics, three
photo cards per desktop row, Open Map and group actions. It reuses original Figma
photos, icons and the header image with Playfair Display and Plus Jakarta Sans.
Trip titles, dates, membership roles, traveler counts and activity counts come
from the current user's accessible trips. Covers are decorative destination
illustrations; finance totals are not invented.

**+ Plan New Trip** opens the separate [A13 Create Travel Group](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=108-536)
screen. Group Details and Invite Members sit on the left; Import Plan sits on the
right. The workspace uses 744px / 528px columns at a 1440px viewport and stacks on
phones. Back to My Trips returns to the cards. The old inline form and custom
preview have been removed.

Choose **Start Blank**, fill the group name, destination and dates, then choose
**Create Group** to create a private Trip with its empty daily schedule. Timezone
is available in an expandable field, defaulting to Asia/Ho_Chi_Minh. The owner can
edit or delete a trip through its card menu. **Open Map** opens the real itinerary.
The account menu and sign-out remain available there; returning refreshes cards.

The invitations panel displays the real current owner. Invitations, copying join
links, importing saved plans, Trip Assistant, expenses, saved places and Save Draft
are unavailable in this increment. Their controls are disabled or explain their
unavailability. Creating a blank group saves only the existing Trip entity and
does not claim to send invitations or import costs.

Creation/update payloads retain the existing API shape. Client validation rejects
missing names/destinations, invalid or inverted dates, dates outside years
0001–9999, ranges over 365 days and unsupported timezones. The API remains
authoritative. Failed saves preserve the draft; a synchronous guard suppresses
duplicate submissions. Editing sends the saved expected version. Deletion retains
explicit confirmation. Private list responses add optional current-user role,
active-member count and activity count fields, documented in the API contract.

## Verification

Validation uses isolated PostgreSQL 18 databases on port 55434, preview mail and
Edge through an ignored local Playwright configuration. The user's running
database on port 55433 is preserved. No Google consent or real Gmail delivery is
used. Final checks are recorded below.

Browser coverage includes real create/reload/edit/open-map/sign-out, My Trips
tabs and separate screen navigation, actual traveler/stop counts, desktop column
geometry, phone overflow and recovery after a failed create request. Web unit
coverage includes navigation, date validation, draft preservation and duplicate
write suppression. The new API summary regression covers owner/editor access,
per-trip counts and outsider filtering, and failed before implementation.

Screenshots: `test-results/my-trips-desktop.png`,
`test-results/my-trips-mobile.png`, `test-results/create-travel-group-desktop.png`,
`test-results/create-trip-desktop.png` and `test-results/create-trip-mobile.png`.
Local logs: `.local/planner-final-browser.log`, `.local/planner-build.log` and
`.local/planner-final-verify.log`. Remote CI and PostgreSQL 16 are Not Run.

Final local results, 25 November 2026 (Asia/Saigon):

- `npm run verify`: Exit 0; documentation validation, lint, both workspace
  typechecks, 127 API tests and 7 web tests passed.
- Full Edge browser regression: 25 passed. After the final create-screen spacing
  adjustment, all 3 Travel Planner browser cases passed again.
- Production builds and `git diff --check`: Exit 0.
- Screenshot review confirmed full-width card photos, matching card/header styles,
  the separate three-section create screen and phone layouts without overflow.
- Independent review found the missing itinerary account menu; it was restored,
  verified through real browser sign-out and re-reviewed with no remaining findings.

Source SHA-256: `520e5ff32b298a5fb399d3fae8ab7522541d97c3ba586d3413c51ab4726968d0`. The fingerprint includes web source/assets,
web/browser tests, the trip-list service and its affected API tests, sorted by path
with path/content separators. Documentation and local credentials are excluded.

## Local use

Use the existing [startup guide](../user-management/implementation.md). The local
app is served at the configured origin. Sign in, open **Travel Planner**, then
choose **+ Plan New Trip**. Existing saved trips remain accessible from My Trips.
