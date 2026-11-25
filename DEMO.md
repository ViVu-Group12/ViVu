# ViVu Travel v1.0 demo

Demo integration branch: `feat/vivu-travel-v1-0`. It merges the account, daily
itinerary, Create Trip UI and traveler navigation topic branches, plus the demo
bug fixes. It does not merge or deploy to `main`.

## Run locally

Use the [startup and environment guide](specs/user-management/implementation.md).
Keep an existing local `.env` and database. Database resets are not needed to
switch to this branch. Local credentials and assistant settings are not included.

```text
git fetch origin
git switch feat/vivu-travel-v1-0
npm ci
npm run build
npm run db:migrate
```

Start the API and web development servers in separate terminals using
`npm run dev:api` and `npm run dev:web`. The default app origin is
<http://127.0.0.1:5173/>. Mail and Google sign-in depend on local configuration;
preview mail supports local email-verification demos without sending real email.

## Suggested demonstration

1. Sign in to a verified account, or complete email-first registration.
2. Open My Trips and choose **+ Plan New Trip**. **Start Blank** is selected by
   default so creating a Trip does not require the unfinished import feature.
   Enter the trip name, destination and dates, and choose **Create Group**.
3. Choose **Open Map**, then the **Itinerary** tab. Add, edit and remove an
   activity. Reload to show that saved trips and activities persist.
4. Propose an overlapping activity. Cancel the warning to leave the itinerary
   unchanged, or explicitly confirm to save the overlap.
5. Open Destinations, filter the design examples, open details, then open the
   account profile. Later-sprint buttons display a named in-progress message.
6. Save a Trip draft and reopen it in the same browser session. Account-scoped
   drafts remain separate from saved Trips and from other accounts.

## Demo boundaries

Accounts, saved Trip CRUD and daily activity scheduling use the real API and
database. Explore now has an interactive MapLibre/OpenFreeMap map and Photon
Vietnam place search with no API keys. Selecting a search result shows a marker
and Google Maps link; it does not automatically save a database record.
The recommendation cards remain labeled Figma design previews. Live catalog
sources, AI assistance and verified venue contacts are unfinished Sprint 2 work.
Group invitations, importing plans, expenses, reviews, saved places and preference
storage show in-progress feedback rather than pretending to save or send data.

## Bug fixes and verification

- My Trips now reads every API page. A real browser regression creates 21 Trips
  and checks that all 21 appear despite the default 20-item API page size.
- Trip creation and updates reject numeric timezone offsets such as `+07:00`.
  JavaScript and PostgreSQL interpret their signs differently; named IANA zones
  remain supported. Regression checks cover day integrity and `Etc/GMT` aliases.
- New Trip forms select Start Blank by default, so the primary Create Group
  action saves immediately instead of opening the unfinished import feature.
- Existing activity draft guards, version conflicts, overlap confirmation,
  account isolation and browser navigation remain covered by the regression suite.

Local merged-branch verification on 25 November 2026:

- `npm run verify`: passed documentation validation, lint, both workspace
  typechecks, 133 API tests and 20 web tests.
- Full Edge browser suite: 29 passed, including real create/reload/edit activity
  flows, account privacy, 21-Trip pagination and draft/history guards.
- Production builds and `git diff --check`: passed.
- Independent API review found the numeric timezone discrepancy; the fix passed
  re-review and real database regressions. Both bug regressions failed before
  their fixes and passed afterward.

Test databases are isolated from development data. Remote CI and deployment are
not claimed complete; the workflow triggers on `main` pushes and pull requests,
and this demo is published as an integration branch only.
