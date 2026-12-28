# US028 View saved itinerary routes and distances

Feature: [Trip and Itinerary Management](../README.md)
Story ID: US028
Status: Active, [issue #81](https://github.com/ViVu-Group12/ViVu/issues/81). Estimate and sprint pending.

## User Story and Acceptance Scenarios

### US028 — View saved itinerary routes and distances (Priority: P2)

As an active Trip member, I want to see road routes and distances between saved places, so that I can judge whether each day is practical.

**Independent verification:** Save two mapped stops on each of two days, interleave a text Activity, switch day and vehicle, then reorder, delete and simulate a failed lookup.

- **US028-AC01:** Given a place chosen on the map or in Explore, when an Owner or Editor saves and reloads it, then its coordinates survive and drafts and search-only results remain outside the route.
- **US028-AC02:** Given a mixed plan, when I view one day, then numbered markers and blue Goong road lines follow only saved located Activities in committed order and indicate excluded text entries.
- **US028-AC03:** Given multiple days, when distances load, then the map shows the current day and the plan shows day and Trip distances summed in metres without overnight legs.
- **US028-AC04:** Given Car or Bicycle, when I switch mode or change the saved order, then distances and geometry reflect the new selection and late responses cannot replace them.
- **US028-AC05:** Given fewer than two located stops or identical consecutive coordinates, when I open the plan, then no unnecessary lookup runs and duplicate positions contribute zero distance.
- **US028-AC06:** Given a provider or network failure, when a leg cannot be verified, then affected totals are unavailable, retry is offered and manual planning and pins remain usable.
- **US028-AC07:** Given a private Trip, when a route is requested, then active Viewers can read, non-members and foreign days or stops get 404 and stale day versions get 409 without a provider call.

## Data and interfaces

See the [data model](../data-model.md), [contract](../contracts/openapi.json) and
[manual scheduling](../us-005-manage-activities/spec.md). This display is independent
of the [ordering preview](../us-007-suggest-selected-activity-order/spec.md).
