# Plan for US018 View place reviews and ratings

Implement only [this story](spec.md) under FR24. Priority P1; revised estimate pending.

## Decisions and Design

Resolve the shared [open decisions](../../../docs/business/open-points.md) before implementing affected publication, file validation or retention behavior. Keep evidence files private, derive ownership server-side and bind completed uploads to the intended record. No booking gate or automatic authenticity badge.

For submission, validate rating, record visibility and attachment ownership/completion; persist the review and evidence links atomically with retry protection. For reads, filter by publication/access policy before calculating count and mean. Invalidate dependent summary evidence when public reviews change. Upload storage cleanup and authorization must be included in the implementation design.

## Validation

Run all US018-AC scenarios, including negative permissions and failure paths. Record build, environment, actual outcomes and evidence. No implementation or passing application test is claimed.
