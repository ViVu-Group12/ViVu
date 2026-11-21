# Plan for US017 Submit a review

Implement only [this story](spec.md) under FR23. Priority P1; revised estimate pending.

## Decisions and Design

Resolve the shared [open decisions](../../_shared/business/open-points.md) before implementing affected publication, file validation or retention behavior. Keep evidence files private, derive ownership server-side and bind completed uploads to the intended record. No booking gate or automatic authenticity badge.

For submission, validate rating and record visibility; validate attachment ownership/completion only when supplied; persist the review and any attachment links atomically with retry protection. For reads, filter by publication/access policy before calculating count and mean. Invalidate dependent summary evidence when public reviews change. Upload storage cleanup and authorization must be included in the implementation design.

## Validation

Run all US017-AC scenarios, including negative permissions and failure paths. Record build, environment, actual outcomes and evidence. No implementation or passing application test is claimed.
