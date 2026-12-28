# US023 Manage owned service listings

Feature: [Provider Management](../README.md)
Story ID: US023
Status: Active scope; local API and UI verification updated on `feat/59-provider-service-listings` (integrated with merged US022/PR #73 and US027/PR #68; SQL-seeded Admin approval states pending PR #75 for US025–US026). See [evidence](../acceptance-evidence.md).
Delivery: Local implementation verified on `feat/59-provider-service-listings`

## User Story and Acceptance Scenarios

### US023 — Manage owned service listings (Priority: P1)

As a Provider, I want to manage the address, menu, prices and optional photos for my service listings, so that visitors can see what I offer and what it costs.

**Independent verification:** Use two independent Provider owners, an applicant, an Admin and anonymous requests. Exercise every scenario directly through the API and verify persisted state, public eligibility, versions and audit records.

**Requirement mapping:** FR32; BR41-BR46 and existing BR02-BR04/BR35/BR40.
**Interface:** [Draft API contract](../contracts/openapi.json), operations tagged US023.

- **US023-AC01:** Given an owned profile, when valid service details are saved, then create an owned draft with the service address and pricing details for its category. Only a restaurant needs menu items with prices to submit for review. Photos are optional.
- **US023-AC02:** Given another Provider's listing, when a private read/write is attempted, then return 404 and make no changes.
- **US023-AC03:** Given an approved listing is edited or archived, when saved, then changed content is withheld pending re-approval or the archived listing's fields leave discovery. An eligible linked Goong place remains available.
- **US023-AC04:** Given a submitted or approved service version, when its owner changes the address, menu, price or photos, then increment the version and return the edited service to Draft without publishing the changes.
- **US023-AC05:** Given an approved listing linked to a discovery record, when the owner archives it, then retain stable historical references but remove the listing's public eligibility without changing any Trip or expense. An eligible linked Goong place remains available under the same record ID.
- **US023-AC06:** Given an unsupported category, invalid contact, negative or fractional VND price, invalid photo link or stale version, when the owner saves a service, then reject the mutation without partial writes.

- **US023-AC07:** Given a Provider enters a listing address with matching Goong candidates, when the lookup completes, then show candidate names, addresses and map positions and ask the Provider whether one is the same establishment. Address equality alone never links or replaces a record.
- **US023-AC08:** Given a candidate shown for the current listing address, when the Provider confirms it is the same establishment, then store the selected stable Goong place ID with that listing version. After publication approval, use one discovery record and prefer approved supplied Provider fields; keep Goong values for absent fields and retain the base record and its historical references.
- **US023-AC09:** Given the Provider rejects all proposed candidates or a successful lookup finds none, when the Provider continues, then save a new independent listing for the existing approval workflow. Publishing it creates a separate discovery record without altering the rejected Goong places. An unavailable lookup shows an explicit retry state. Changing the address clears the previous match decision and requires lookup and confirmation again.

## Data and Interfaces

Read the [data model](../data-model.md), [contract](../contracts/openapi.json) and [scope authority](../../_shared/business/scope-update.md). Identity and ownership come from the live session. Require current expectedVersion for state changes, lock the target before validating its transition, and commit decisions, role grants, eligibility versions and audit together. Private reads/writes to another Provider's resources return 404; missing session returns 401 and non-Admin administration returns 403. Browser mutations retain the existing CSRF checks.

## Dependencies

US022; Sprint 2 catalog. Cross-feature integration follows the [Sprint 3 backlog](../../../docs/planning/sprint-3-backlog.md). Provider approval is not evidence of a visit, verified purchase, allergy safety or current availability. Admin/Provider status grants no private Trip, expense or receipt access. Booking, Slot, checkout and payment stay excluded.

## Success Criteria

Record actual outcomes for every US023-AC scenario on an identified build. The user approved the scope on 5 December 2026; schema details, implementation estimates and outstanding policy choices remain draft. A documentation validation result is not application acceptance evidence.
