> Scope precedence: [Current product scope](../business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; booking-verified reviews require redesign.

# Test Plan and Test Cases
## 1. Scope
Sprint 1 tests FR01–FR06 and AC01–AC05. The later cases below are planned coverage for Sprints 2–3 and final acceptance, not tests claimed as already run.
## 2. Test strategy
Use unit tests for time overlap, rounding and lifecycle rules; integration tests against real PostgreSQL for locks, constraints, rollback and authorization; API tests for access boundaries; and browser E2E for user journeys. Re-run previous sprint coverage after each increment.
Entry: runnable build, migrated test database, known seed and recorded environment. Exit: mandatory acceptance criteria pass, no unresolved Critical/High defects and linked evidence.
Critical means severe data loss/exposure or an unusable release. High includes overbooking, incorrect financial totals, authorization bypass or a blocked principal flow. Medium has a usable workaround; Low is a minor nonblocking defect. QA/PO agree triage.
## 3. Test logistics and data
Prepare Travelers A/B/C and outsider X, Providers P/Q and an Admin seed. A owns Trip T; B is Editor and C Viewer. Seed published/draft Services, future capacity-1 and capacity-3 Slots and a past Slot for fulfillment/review. Use an injected test clock; do not change the system clock.
Use an isolated test database. Record build, environment, seed, runner, expected/actual result and evidence. Never report an unexecuted case as passing.
## 4. Test design techniques
| Technique | Inputs | Expected distinction |
|---|---|---|
| Equivalence partition | Positive integer quantity vs zero/negative/fraction | Accept only valid quantity |
| Boundary value | 1, remaining, remaining+1; rating 0,1,5,6 | Exact capacity/rating limits |
| Time boundary | Just before, at and after start/end | Cancel before start; complete from end |
| Interval analysis | Overlap vs adjacent half-open intervals | Warning only on intersection |
| State transition | Valid and terminal-state transitions | Reject invalid edges without mutation |
| Concurrency | Last place, duplicate key, duplicate review | One correct outcome under contention |
| Financial invariant | 100000/3, 2/3, update/delete | Exact allocation and zero-sum balances |
## 5. Decision table for itinerary writes
| Session | Active member | Trip role | Correct TripDay | Result |
|---|---|---|---|---|
| No | Any | Any | Any | 401 |
| Yes | No | Any | Any | 404 under hidden-resource policy |
| Yes | Yes | Viewer | Yes | 403 |
| Yes | Yes | Owner/Editor | No | 404 |
| Yes | Yes | Owner/Editor | Yes | Validate input/version/overlap, then write |
## 6. Test cases and traceability
| ID | FR / WBS | Scenario | Expected result |
|---|---|---|---|
| T01 | FR01–02 / 1.6 | Register, login/logout, duplicate case/space email | One normalized account; revoked session unusable |
| T02 | FR01–02 / 1.6 | Wrong password, public ADMIN role and unauthenticated API | Generic login error; no Admin creation; 401 without session |
| T03 | FR03–04 / 1.7 | Create/edit Trip and Activity, refresh and restart API | Persistence; invalid dates/times rejected |
| T04 | FR05–06 / 1.7 | Overlap, adjacent interval and date shortening | Warn only for overlap; no silent activity deletion |
| T05 | FR03–06 / 1.7 | Foreign Trip IDs, mismatched day/activity and stale version | Unauthorized access blocked; no lost update |
| T06 | FR07–09 / 2.3–2.4 | Draft/publish/filter/sort and cross-Provider edits | Only published public; correct filters; owner-only edits |
| T07 | FR10–12 / 2.5 | Book, change price, fail checkout, quantity 0/negative | Snapshot unchanged; failure holds nothing; bad input rejected |
| T08 | FR15 / 2.6 | Two distinct synchronized requests for capacity 1 | Exactly one success, one Booking and reserved=1 |
| T09 | FR15 / 2.6 | Same key/payload retry; changed payload; simultaneous duplicate | No duplicate; changed payload conflicts |
| T10 | FR13–15 / 2.6 | Cancel before/at/after start; repeat cancel; early complete | Valid edges only; capacity released once |
| T11 | FR08,13–15 / 2.6 | Wrong Provider, capacity decrease, archive versus checkout race | Correct ownership and serialized availability/publication |
| T12 | FR16–17 / 3.2 | Accept valid, wrong-email, expired, revoked and reused invite | One eligible membership; invalid tokens rejected |
| T13 | FR18 / 3.2 | Editor itinerary; Viewer write; Editor invite; revoked access | Only authorized actions succeed |
| T14 | FR19–21 / 3.3 | 100000/3, 2/3 and over-budget recording | Exact shares and zero-sum balances; visible budget warning |
| T15 | FR19–22 / 3.3 | Edit/delete expense; deactivate historic member; book service | Totals update; history retained; no automatic expense |
| T16 | FR23–24 / 3.4 | Review foreign/incomplete Booking; duplicate race; rating 0/6 | One eligible review; correct aggregate |
| T17 | FR25 / 3.5 | Compare optional dashboard with seeded database | Correct scoped counts; omit if stretch deferred |
| T18 | NFR01,05 / 3.6 | Change resource IDs, omit CSRF, repeated login and inspect logs | Access/CSRF protected, rate limiting, no secrets |
| T19 | NFR03–04 / 3.6 | 20 concurrent users; 375px/1440px; keyboard use | Measure proposed targets and record deviations |
| T20 | NFR06 / 3.7,4.1 | Fresh clone startup and upgrade prior sprint database | Repeatable setup; prior data preserved; seed not duplicated |
## 7. Reporting
All cases are initially Not Run. Maintain a report with Test ID, commit/build, environment, date, runner, actual result, Pass/Fail/Not Run and evidence/bug. Preserve failure history after retesting. T17 is optional; mandatory cases require evidence before release.
## 8. End-to-end acceptance
Register → create Trip → add activity → Provider publish → Traveler book → invite Editor/Viewer → split expense → Provider complete → Traveler review. Present last-slot concurrency evidence and reproducible startup separately.

## Planning assistance regression cases

| ID | Requirement | Scenario | Expected result |
|---|---|---|---|
| T21 | FR26 / US007 | Empty selection, prompt-only request, Viewer, foreign day, model adds/misses/duplicates IDs | Reject without an itinerary write |
| T22 | FR26–27 / US007 | Valid selected A/B/C preview; reject it; LLM timeout | Preview uses exactly A/B/C; saved data unchanged; manual planning available |
| T23 | FR27 / US007 | Confirm current preview, confirm stale preview, reorder selected subset | Only current authorized confirmation writes; unselected relative order and all Activity times are preserved |

These cases are Not Run. Assert version changes only on explicit valid writes; a model response is not permission to update or book anything.
