# Issue #31 UI/UX Handoff — Discovery, External Contact & Planning Assistance

- **GitHub Issue:** `#31` (`feat: design discovery, external contact and planning-assistance UI/UX`)
- **Sprint / WBS:** Sprint 2 · WBS 2.1 (UX / Frontend)
- **Downstream Implementation Issues:** `#33` (catalog, manual filters, details, external contact), `#35` (exact-selection itinerary order preview & confirmation)
- **Active Scope & Rules:** `US009`, `US019`, `US020`, `US007` · `BR31–BR35` (no Provider role, no internal Booking, no Availability Slot, no checkout/payment)

---

## 1. Figma Deliverables (`ViVu - UI_UX Design`)

- **Sprint 2 Page (`12 - Sprint 2 · Discovery, Contact & Order Preview (#31)`):**
  <https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=279-148>

### Frames & Prototype Flows

| ID | Frame Name | Direct Figma Link | Primary Coverage |
|---|---|---|---|
| **S2-1** | `S2-1 · Discovery Catalog & Manual Filters (US009)` | [Open S2-1](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=279-149) | Flow 1 start · Manual Kind/Region/Price/Allergy filters, provenance, freshness, pagination, unknown evidence |
| **S2-2** | `S2-2 · NL Search · Interpreted Filters & Allergy Safety (US019)` | [Open S2-2](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=279-308) | Editable Preferences vs Hard Allergy Exclusions, Ingredient & Cross-Contact Unknown, Ambiguous Allergy Clarification |
| **S2-3** | `S2-3 · Discovery States · Loading, Empty & LLM Fallback (US009/US019)` | [Open S2-3](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=279-404) | Loading, Empty (0 evidence-backed matches), LLM-Unavailable Manual Fallback, Invalid Model Output / Prompt Injection Rejected |
| **S2-4** | `S2-4 · Establishment Detail · Evidence & External Contact (US020)` | [Open S2-4](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=280-148) | Validated Website & Phone actions, External Navigation Disclaimer (no booking), Missing/Unsafe Contact edge state |
| **S2-5** | `S2-5 · Itinerary · Select Activities & Read-Only Order Preview (US007)` | [Open S2-5](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=280-220) | Flow 2 start · Explicit activity selection (3/4 selected, 4th locked), Read-Only Order Preview, Confirm & Dismiss |
| **S2-6** | `S2-6 · Ordering Guardrails · Stale Version, Permission & Fallback (US007)` | [Open S2-6](https://www.figma.com/design/gtDCIwVgmYKBV4n7dkmb7D/ViVu---UI_UX-Design?node-id=280-319) | 409 Stale Version Conflict, 403 Viewer Read-Only, 400 Empty Selection Rejection, Invalid Model IDs / LLM Unavailable Manual Fallback |

- **Clickable Prototype (Local Verification):** Open `prototype/index.html` in a browser and use the bottom **Prototype Dock** (`State: Success / Loading / Empty / Error / Invalid AI`, `Role: Owner / Editor / Viewer`, `Stale version` toggle).

---

## 2. Acceptance Scenario Mapping (20 / 20 Scenarios)

### US009 — Discover places, regional foods and establishments (`#33`)

| AC | Requirement Summary | Figma Frame | Prototype Verification |
|---|---|---|---|
| **US009-AC01** | Eligible source-backed records with kind, provenance & known update time; no Provider/Slot claims | `S2-1` | `Explore · Recommended`: each card shows `Kind`, `Source · Updated`, and header notes `No Provider slots · No internal booking`. |
| **US009-AC02** | Manual Kind, Region, Indicative Price filters & consistent pagination without LLM | `S2-1`, `S2-3` | Click `Manual filters` → filter by `Kind`, `Region`, `Indicative price`, `Exclude allergen` + `Prev / Next` pagination. |
| **US009-AC03** | Missing price, rating, ingredient or freshness evidence shown explicitly as `Unknown` / `Unrated` | `S2-1`, `S2-4` | Cards & Detail explicitly show `Unrated`, `Price: Unknown`, `Ingredient evidence: Unknown`, `Cross-contact: Unknown`. |

### US019 — Search using natural language (`#33`)

| AC | Requirement Summary | Figma Frame | Prototype Verification |
|---|---|---|---|
| **US019-AC01** | Interpreted region/preference & allergy filters displayed & editable; known conflicts excluded | `S2-2` | Search e.g. `Da Nang noodles, no peanuts` → split `Preferences (soft)` vs `Hard allergy exclusions` chips + hidden conflict notice. |
| **US019-AC02** | Missing ingredient/cross-contact labeled `Unknown`; zero allergy-safe guarantee | `S2-2`, `S2-4` | Section 3 evidence banner + per-card `Cross-contact: Unknown — confirm directly`. |
| **US019-AC03** | Ambiguous allergy constraint requests clarification without silently relaxing | `S2-2` | Search `no nuts` / `nut allergy` → opens `Clarify ambiguous allergy` box with `Peanuts / Tree Nuts / Sesame Seeds` checkboxes + `Confirm Exact Exclusions`. |
| **US019-AC04** | No evidence-backed matches explained without inventing venues | `S2-3` | Switch Dock `State = Empty` or apply strict filters → `No evidence-backed matches found` + excluded conflict count. |
| **US019-AC05** | Invalid model filters/IDs or injected instructions rejected; zero itinerary writes | `S2-3` | Switch Dock `State = Invalid AI` → `Search interpretation rejected (BR34)` banner; manual filters stay active. |
| **US019-AC06** | Unavailable LLM keeps structured manual discovery available | `S2-3` | Switch Dock `State = Error` → NL input disabled with fallback banner; `Manual filters` remain usable. |

### US020 — Contact a hotel or restaurant externally (`#33`)

| AC | Requirement Summary | Figma Frame | Prototype Verification |
|---|---|---|---|
| **US020-AC01** | Validated website and phone actions displayed on establishment detail | `S2-4` | Open `Place Detail` (e.g. `Dragon Bridge`, `Bep Que`) → `Visit Website ↗` and `Call +84 ...` shown. |
| **US020-AC02** | Website action navigates externally without booking or confirmation claim | `S2-4` | Click `Visit Website ↗` → external navigation modal with explicit no-booking/no-availability disclaimer. |
| **US020-AC03** | Call action invokes telephone handler without automatic reservation | `S2-4` | Click `Call` → telephone handoff modal with explicit no-reservation notice. |
| **US020-AC04** | Missing contact or unsafe URL scheme unavailable; no contact invented | `S2-4` | Open venue with missing/non-HTTP(S) contact (e.g. `My Khe Beach`) → `Website unavailable (missing or invalid URL)` / `Phone unavailable`. |

### US007 — Review an order for places I selected (`#35`)

| AC | Requirement Summary | Figma Frame | Prototype Verification |
|---|---|---|---|
| **US007-AC01** | 0 selected activities or free-form prompt rejected; no destination/activity generated | `S2-6` | On `Explore · Itinerary`, uncheck stops so `< 2` selected and click `Preview order` → inline rejection banner (US007-AC01). |
| **US007-AC02** | Exact selected A/B/C from one TripDay shown in read-only preview; saved data unchanged | `S2-5` | Check 3 of 4 stops → click `Preview order (3)` → read-only preview shows `Exact 3/3 IDs`, 4th stop `Unselected · Locked`. |
| **US007-AC03** | Unknown, omitted, or duplicate model IDs rejected without changing itinerary | `S2-6` | Switch Dock `State = Invalid AI` on Itinerary → `Ordering preview rejected — invalid model IDs (US007-AC03)`; manual drag stays active. |
| **US007-AC04** | Dismiss preview or model failure leaves manual planning usable and saves nothing | `S2-5`, `S2-6` | Click `Dismiss` or set Dock `State = Error` → saved itinerary unchanged; manual `↑ ↓` and drag handles remain active. |
| **US007-AC05** | Explicit confirm applies selected positions atomically; unselected entries, dates & times unchanged | `S2-5` | Click `Confirm & Apply Order` → only selected stop order updates (`v+1`), all stop times and unselected stops stay untouched. |
| **US007-AC06** | Stale day version (409) or Viewer permission (403) rejected without mutation | `S2-6` | Toggle Dock `Stale version` (`Reload Latest` banner, Confirm disabled) or `Role = Viewer` (`403 Read-Only` banner, Preview & Confirm locked). |
| **US007-AC07** | Manual version-checked reorder remains available when LLM is unavailable | `S2-6` | With Dock `State = Error`, manual `↑ ↓` and drag-and-drop reordering still increment `v+1` cleanly. |

---

## 3. Open Decisions & PO Sign-Off Notes

- **UI Wording (`OP15`):** Standard wording for `Unknown evidence`, `Cross-contact: Unknown`, and `Clarify ambiguous allergy` has been applied across Figma (`S2-1`–`S2-4`) and `prototype/` for review; adjust if PO requests alternate copy.
- **Unresolved Technical / Product Scope (`OP09`, `OP13`):** Catalog source ownership, freshness SLA, rating display redesign, and LLM vendor/latency budgets remain open and are not assumed as approved in this UI/UX deliverable.
