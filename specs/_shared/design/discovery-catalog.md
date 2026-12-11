# Discovery catalog and Goong Explore

Explore uses the Goong map and Places search from the Sprint 3 demo. Configure
`GOONG_API_KEY` for server-side place lookup and `VITE_GOONG_MAPTILES_KEY` for
browser map tiles. Live place lookup uses the signed-in traveler session and the
existing account and IP request budgets.

The expanded Explore panel has explicit type, region, price and dietary filters
for public catalog records and can show labeled sample places for the demo.
Guests can browse and open catalog details at `/discover`. The
catalog endpoints remain available for records supplied through an approved data
source. Run `npm run catalog:seed -w @vivu/api` after migrations to install the
small, manually checked catalog from official venue and tourism pages. The seed
reads a local file and makes no external requests. Live Goong search does
not populate that catalog or establish prices, ratings or ingredient safety.

The seed leaves other catalog records intact. Explore labels fictional examples
as demo places. Listings without verified ingredient and cross-contact data are
excluded when an allergy filter is selected.
