# Interactive Vietnam map

The Explore screen uses MapLibre GL JS and the OpenFreeMap Liberty style at
`https://tiles.openfreemap.org/styles/liberty`, without API keys. The initial
camera is Hanoi at longitude 105.8542, latitude 21.0285, zoom 13. Native map
attribution stays visible. Tile-provider data and availability are external.

On map load, a custom GeoJSON symbol layer adds the user-requested labels
“Quần đảo Hoàng Sa (Việt Nam)” at [112.0, 16.5] and
“Quần đảo Trường Sa (Việt Nam)” at [114.0, 10.0]. They appear when the relevant
area is in view; the initial Hanoi camera does not include those coordinates.

`apps/web/src/map/VietnamMap.tsx` exports `VietnamMap` and `SelectedPlace`.
Its optional `onSelectPlace` callback receives `{ name, address, lat, lng,
category }` once the user selects a search result. This callback enables future
database integration; selecting a result alone does not create an Activity or
claim that a place was saved.

Search uses Photon with a 300ms debounce and the requested Vietnam location bias:
`https://photon.komoot.io/api/?q=...&lat=16.0&lon=108.0&limit=5`.
Responses are filtered to country code VN, case-insensitively, and invalid
coordinates are rejected. New queries abort previous requests and suppress stale
responses. Results show names, categories and addresses and support keyboard
selection. Empty, failed and unsupported-WebGL states are explicit.

Selection preserves GeoJSON longitude/latitude order when flying the map and
placing a custom marker. Popup text is inserted through DOM textContent rather
than HTML interpolation. The external Google Maps link is generated only from
validated numeric coordinates and uses noopener/noreferrer.

Vite excludes MapLibre from dependency optimization and explicitly bundles its
module worker URL, avoiding missing-worker failures in development and production.
Map resize observers, requests, markers and map instances are cleaned up on unmount.

Verification: web tests cover Vietnam filtering, coordinate order, map setup,
label installation, debounce, callback delivery and safe popup content. The real
Edge worker/marker/popup test uses controlled external-service responses, so it
does not claim public service uptime. Existing Trip creation and navigation
browser scenarios also pass. Full local logs are ignored under `.local/map-*.log`.

Official references: [MapLibre Map API](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/),
[Marker API](https://maplibre.org/maplibre-gl-js/docs/API/classes/Marker/) and
[Photon API](https://github.com/komoot/photon/blob/master/docs/api-v1.md).

Final local verification: `npm run verify` passed with 133 API and 20 web tests;
all 29 Edge browser tests passed. Production build emits the MapLibre worker
asset. Both public service endpoints returned HTTP 200 without credentials during
the integration check. Independent review found no actionable issues.
