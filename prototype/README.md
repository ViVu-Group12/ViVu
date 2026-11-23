# ViVu Clickable UI/UX Prototype (Issue #2)

Self-contained browser-runnable HTML/CSS/JS clickable prototype for **GitHub Issue #2** (`feat: design UI/UX and clickable prototype`), built with **Concept A — Nature Green** design tokens and aligned with the active Traveler scope in [ui-sketches.md](../specs/_shared/design/ui-sketches.md), [scope-update.md](../specs/_shared/business/scope-update.md), and [business-rules.md](../specs/_shared/business/business-rules.md).

## Design Source (Figma)

- **Official Figma File (Concept A — Nature Green + Concept B Comparison + Mobile M1–M3)**:
  <https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design>

## How to Run Locally

No build step or Node installation is required:

1. Open [index.html](index.html) directly in any modern browser, **or**
2. Serve this folder locally:
   ```bash
   python -m http.server 8080 --directory prototype
   ```
   Then visit `http://localhost:8080`.

## Interactive Prototype Controls

The floating dark **Prototype Dock** at the bottom of the screen lets reviewers jump between all 13 Figma screens (`A1`–`A15`) and test all required acceptance states live:

- **Screen**: Jump directly to any Concept A Traveler screen (`Home`, `Sign In`, `Sign Up`, `Destinations`, `Explore · Recommended`, `Explore · Itinerary`, `Explore · Saved`, `Place Detail`, `My Trips`, `Create Group`, `Group & Expenses`, `Profile`, `UI States`).
- **State**: `Success` | `Loading` | `Empty` | `Error` (mandatory 4 states across key flows, including graceful fallback behavior where manual filters, drag-and-drop itinerary editing, and original public reviews remain accessible during service errors).
- **Role**: `Owner` | `Editor` | `Viewer` (enforces live permission boundaries: `Viewer` is read-only; `Editor` can edit itinerary only; `Owner` controls invites, VND financial writes, settlements, and trip deletion).
- **Stale version**: Simulates a collaborator saving a newer itinerary version so reviewers can test the `Reload Latest` conflict recovery banner.

## File Structure

- `index.html` — Entry shell (opens directly in any browser without a build step)
- `styles.css` — Concept A — Nature Green design system & responsive layout matching Figma (`04 - Concept A`)
- `data.js` — Source-backed discovery records, Da Nang – Hoi An 3-day itinerary, exact integer-VND split logic, and deterministic filter interpreter
- `views.js` — Full-bleed Explore Map, floating Trip Assistant, and all 13 Traveler screen & modal renderers
- `app.js` — Event delegation, drag-and-drop reordering, modal workflows, and Prototype Dock controller
- `assets/` — Curated Vietnam destination photography

## Screen & Specification Coverage

| Prototype Screen | Figma Ref | Spec / Business Rules Covered |
|---|---|---|
| **Home** | A1 | Natural-language search entry, quick presets, featured Vietnam regions, active trip summary |
| **Destinations** | A10 | Region cards, regional specialties, indicative VND ranges, source update dates |
| **Explore Map — Recommended** | A2 | FR28 / BR33–BR34: NL query converted to visible editable filter chips, manual filters independent of LLM, deterministic hard allergy exclusions, explicit `Unknown` cross-contact labels |
| **Explore Map — Itinerary & Ordering** | A3, A14 | US004–US007 / BR05–BR08, BR31–BR32: User-chosen activities, time overlap warning + conscious keep/shift, stale-version conflict (`Reload Latest`), exact-selection read-only ordering preview (`Apply / Dismiss`) |
| **Explore Map — Saved** | A9 | Bookmark comparison and empty-state guidance |
| **Place Detail & AI Review Summary** | A7 | FR29–FR30 / US018, US020–US021 / BR35–BR38: Validated `Visit Website ↗` and `Call` external navigation with disclaimer, missing-contact explicit states, zero booking/checkout UI, balanced summary with notable details in both directions, original reviews preserved on summary failure |
| **Optional Review Modal** | A11 | US017 / BR25, BR39–BR40: Optional submission (`Skip & Return`), no receipt/booking/activity required, optional private attachment with simulated validation-failure text-only fallback, no automatic Verified badge |
| **My Trips & Create/Import Plan** | A8, A13 | US003 / BR05, BR30: Trip list, single Create/Import flow, Owner-confirmed deletion |
| **Group & Shared VND Expenses** | A4 | US013–US016 / BR19–BR24: Role boundaries (`Owner / Editor / Viewer`), single-use email invites (`Joined / Pending`), Owner-only VND expense entry, exact integer-VND equal splits with deterministic remainder and `0 ₫` reconciled net balance sum |
| **Sign In & Sign Up** | A5, A6 | US001–US002 / BR01–BR04: Traveler-only public registration (no Provider or Admin role selector) |
| **Profile & Settings** | A12 | Traveler profile, VND display, explicit non-retention boundary for search/allergy inputs |
| **Loading / Empty / Error States** | A15 | Live global switcher verifying every key view in all 4 states |
