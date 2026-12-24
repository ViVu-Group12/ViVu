# Discovery access and shared Explore controls

US009, US019 and US020 require a valid signed-in session. The server checks it before returning records, contact data or calling external services. Missing, invalid, expired and revoked sessions return 401. Existing request limits apply in addition to authentication.

There is no standalone catalog page or guest-browsing entry. Destinations keeps its existing interface. Explore has one editable filter state and active result list for natural-language and manual search. AI interpretation populates the manual controls. User changes and clarification retain explicit choices and mandatory exclusions. Superseded responses cannot overwrite newer edits or searches. Manual search remains available on model failure, with source attribution and unknown evidence preserved.

A Provider address lookup proposes Goong candidates with name, address and map position. Explicit confirmation links the stable place ID; approval then applies Provider field precedence with Goong fallback. Rejecting all candidates or a successful lookup with no match leads to an independent listing and discovery record after approval. Failed lookups offer retry, and address edits invalidate earlier decisions.

These are approved requirements awaiting implementation. Application acceptance remains Not Run.
