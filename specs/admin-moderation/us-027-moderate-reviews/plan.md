# Plan for US027 Moderate reviews and refresh public feedback

Implement only [this story](spec.md), FR36, under [the shared model](../data-model.md) and [contract](../contracts/openapi.json). Sprint 3 WBS 3.9; estimate TBD.

## Design and Sequence

1. Review [open decisions](../../_shared/business/open-points.md) and define fields/policy with the actual decision owners before affected implementation.
2. Extend persistence with unique ownership, positive version and valid-state constraints. Keep existing account, Trip, catalog and review data intact.
3. Implement only the US027-tagged operations. Derive identity and check role/ownership on the server. Lock state transitions consistently and reject stale versions with 409.
4. Commit target state, applicable Provider role grant, append-only decision audit and public eligibility/review-set version changes atomically. Never expose private review attachments.
5. Add UI success, pending/rejected, empty, forbidden and version-conflict states. Test public reads and manual fallbacks after every eligibility transition.

## Validation

Execute US027-AC01 through US027-AC06 against a real transactional datastore. Assert rollback on audit failure, two-owner isolation and no publication bypass. Record build/environment/expected/actual outcomes. All application checks for this new story are Not Run.
