# Trip and Itinerary Management Research and Decisions

Authority: [Business Rules](../_shared/business/business-rules.md) (BR05–BR08, BR30–BR32) and [Scope Amendment](../_shared/business/scope-update.md).

## Decisions to Preserve
- One active Owner per Trip; Trips manage inclusive TripDays and Activities.
- Activity ordering via LLM is read-only preview; explicit user confirmation is mandatory.
- Deletions are Owner-confirmed and scoped; updates require current version locking.
