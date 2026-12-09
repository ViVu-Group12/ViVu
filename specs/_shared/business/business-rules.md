# Current Business Rules

Authority: [scope amendment](scope-update.md). Existing IDs remain stable; retired
rules are explicitly distinguished from active behavior.

## Active Rules

- BR01 revised: public Traveler accounts; Admin boundaries require refinement; no Provider.
- BR02–BR04: authenticated resource access, normalized unique email and controlled role assignment;
  public registration assigns Traveler server-side and accepts no Admin/Provider role request.
- BR05–BR08: one active Owner per Trip, valid dates/times, overlap confirmation and no silent data loss.
- BR19–BR20: Owner invites; Editor edits itinerary; Viewer cannot write; email-bound single-use invites.
- BR21–BR24: budgets and equal integer-VND shares; Owner financial writes; deterministic remainder;
  stored shares sum to expense and member balances sum to zero including historic participants.
- BR30 revised: retention remains an explicit decision; Trip deletion is Owner-confirmed and scoped.
- BR31–BR32: user chooses Activities; exact-selection read-only order preview; explicit current-version
  application only; failure/rejection leaves manual planning intact.
- BR33: distinguish dietary preference, known allergy conflict and unknown ingredient/cross-contact data;
  never fabricate or silently relax exclusions or promise allergy safety.
- BR34: schema-validate interpreted filters/IDs; enforce hard exclusions deterministically; no search writes.
- BR35: validated HTTP(S)/phone contacts only; external actions do not create reservations or tracking.
- BR36: importance is detail/aspect-level and independent of sentiment/stars/frequency; preserve
  meaningful positives in negative reviews and negatives in positive reviews without forced balance.
- BR37: attribute every summary claim to evidence, retain dates/context/disagreement and disclose coverage;
  allegations are not verified facts and one report does not imply recurrence.
- BR38: validate IDs/excerpts, treat review instructions as data, invalidate stale evidence summaries,
  and preserve original-review access on failure.

- BR25 revised: review authoring is optional; no receipt/invoice, photo, booking or itinerary Activity is required.
- BR26 revised: eligible public review mean/count; no reviews means unrated.
- BR39: optional evidence must be owned, completed and record-bound; validate file content and configured limits, with no automatic authenticity claim.
- BR40: private proof access, submission/publication separation and aggregate/summary invalidation.

## Retired or Unresolved Rules

BR09–BR18 and BR28–BR29 governed Provider, slots and internal booking; withdrawn.
The old completed-Booking gate is superseded by revised BR25. BR27 is
revised to optional Admin reporting only; scope/metrics require refinement.

The [archived baseline](https://github.com/VuxLaan156/ViVu/blob/c7406e8/docs/archive/shared-review-baseline/docs/business/business-rules.md)
preserves old wording. Do not implement retired rules merely because they remain
in a historical story or diagram.


## Account implementation clarification, 24 November 2026

User-confirmed US001-US002 scope includes Gmail mailbox verification before password
login and Google sign-in. Public roles remain Traveler; stable Google subject is
authoritative and email matches never automatically link password accounts.
See the [approved account design](../../user-management/rebuild-design.md) for user
choices on concurrency, field rules and session lifecycle. This changes no Trip
membership or newer optional-review-evidence requirement.

Email-first signup revision, user approved 24 November 2026: request email code before
collecting name/password. Verification creates only a ten-minute single-use HttpOnly
signup proof. Final registration atomically consumes it and creates the verified
Traveler; no automatic login. No User/password exists before the final step. Existing
credentials cannot be activated or replaced through signup. This supersedes earlier
pending-account creation descriptions; other approved limits and Google policy remain.

User-directed signup correction,24 November2026: an email already belonging to any
User is rejected before verification-code entry. Return409 EMAIL_EXISTS with sign-in
guidance and no new challenge, proof, session or delivery. Apply to case/space-normalized
email, resends and stale verification screens; never replace existing credentials.

### Verification domain validation (user-approved, 24 November 2026)

Before real Gmail verification delivery, reject a nonexistent domain, explicit null
MX or no usable mail route with an email warning; do not reserve or send a code.
Temporary DNS failures ask for retry and send nothing. DNS success does not establish
individual mailbox existence; the code remains the proof of inbox access. Offline
preview does not query DNS. See the account [design](../../user-management/rebuild-design.md).
