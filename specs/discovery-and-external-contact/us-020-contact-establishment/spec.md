# US020 Contact a hotel or restaurant externally

Status: Draft; application tests Not Run. Delivery and estimates pending.

## User Story and Acceptance Scenarios

### US020 - Contact a hotel or restaurant externally (Priority: P1)

As a Traveler or visitor, I want to open a hotel or restaurant website or telephone contact, so that I can arrange services directly with the establishment.

**Independent verification:** Exercise each scenario with seeded source-backed records and failure cases.

- **US020-AC01:** Given an establishment with a validated website and phone, when I view details, then website and call actions are displayed.
- **US020-AC02:** Given a valid website action, when I choose it, then external navigation occurs without creating a booking or claiming confirmation.
- **US020-AC03:** Given a valid telephone contact, when I choose the call action, then the device telephone handler is invoked without automatic reservation.
- **US020-AC04:** Given missing contact details or an unsafe URL scheme, when I inspect contact actions, then missing or invalid actions are unavailable and no contact is invented.

## Scope and Requirements

See [current scope](../../../docs/business/scope-update.md), FR29 / BR35. This story does not authorize itinerary mutation or internal booking.
