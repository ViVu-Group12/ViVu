> Scope precedence: [Current product scope](../../docs/business/scope-update.md) removes Provider and internal booking and adds natural-language discovery plus external establishment contacts. Conflicting content below is historical or pending migration; evidence-required reviews replace the old booking gate.

# Service Catalog Management Research and Decisions

The split into business feature/story folders preserves existing behavior; it
does not approve new scope, estimates, technology vendors or deployments.

## Inputs

Topic Proposal.docx and ViVu Agile Plan provide product/sprint requirements.
[Business rules](../../docs/business/business-rules.md) and
[Open Points](../../docs/business/open-points.md) distinguish source rules,
user-confirmed scope and proposed technical details. Read the individual story's
FR mapping before implementation.

## Decisions to Preserve

Server policies protect resource scope; constraints and transactions preserve
business invariants; manual planning works without LLM service availability.
No autonomous destination selection or whole-trip generation is introduced.
OP01 stack and OP13 vendor/routing/scheduling decisions remain open as documented.

## Remaining Work

Confirm relevant field limits, numeric limits, migration strategy, API error
behavior and actual decision owner/date. Record real experiment results rather
than representing a design proposal as completed research.
