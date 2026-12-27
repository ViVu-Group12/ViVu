# Figma Account UI Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline; one visual task.

**Goal:** Match the approved account screens to the exact A5/A6 Figma source.
**Architecture:** Retain AccountCard state/actions and API contract. Replace only its
presentation, reusing installed fonts and original downloaded Figma assets in scoped CSS.
**Tech Stack:** Existing React18,TypeScript,Vite6,CSS and Playwright.
**Spec:** [visual design](figma-account-ui-design.md),[US001](us-001-register-account/spec.md),
[US002](us-002-manage-session/spec.md).

## Global constraints

Preserve approved email-first signup,15-128 password rule,3-30 display name,all API
behavior and provider availability. No backend/new product flows. Preserve actual.env.
No automatic commit/push. Reference1440x900; assets/fonts/layout from high-fidelity
Figma context only. Terms/password reset remain explicitly outside scope.

## Review focus

- Exact visible assets/root dimensions, logo and background placement.
- Short/mobile viewports, long error messages and no horizontal overflow.
- Code/resend/expiry recovery and rapid duplicate submission retain behavior.
- Google-disabled state and name/password only after mailbox verification.
- Auth CSS does not regress authenticated Trip UI.

## Task1: Account presentation and evidence

Files: apps/web/src/accounts/{AccountCard.tsx,AuthBrand.tsx,accounts.css}; src/main.tsx font imports;
src/assets/auth/*; tests/browser/accounts.spec.ts; feature evidence.
Consumes existing API functions and AccountCard callbacks; produces matching auth screens.

- [x] Download each exact visible Figma asset to the project; inspect dimensions/size.
- [x] Add geometry/font/provider-order visual tests and observe failure on current UI.
- [x] Implement source layout/copy/assets using semantic React/CSS; keep actions unchanged.
- [x] Update existing journey locators for the design's visible labels and run browser suite.
- [x] Verify every static asset has local non-empty file and correct rendered geometry;
  inspect desktop/mobile screenshots against Figma. Fix all in-scope mismatches.
- [x] Run both builds,API/Trip/browser suites,docs checks and source fingerprint; record
  actual outcomes and intentional policy/flow differences, without claiming total parity.
- [x] Obtain one fresh review of the UI scope; address important findings with regressions.

Completed locally24November2026. Evidence: [account acceptance](acceptance-evidence.md).
