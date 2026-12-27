# Provider Management Decisions

## Confirmed scope

The user confirmed Provider profile/service management and Admin Provider approval/content moderation on 5 December 2026. New IDs US022-US027 preserve retired IDs. [Issue #37](https://github.com/VuxLaan156/ViVu/issues/37) supplies the review/backlog task; its original no-Provider note is superseded by this later user decision.

## Proposed implementation

Use existing session/CSRF protections, server-derived ownership, versioned profile/listing state transitions, consistent row locks and atomic audit writes. Public listing eligibility requires an approved Provider, approved current listing, visible moderation state and nonarchived status. Retain source provenance and unknown evidence. Review visibility changes advance a review-set version used by ratings and summaries.

## Outstanding decisions

PO/BA: required business fields, approved service categories, rejection/moderation policy and initial review publication. Tech Lead: audit retention, Admin provisioning, file limits and implementation schema. Team: capacity and story points. See [open points](../_shared/business/open-points.md). Choices in the draft contract are design proposals, not completed implementation or team approvals.
