# US021 Summarize reviews and highlight important positive and negative details

Status: Draft; delivery and estimates pending; application tests Not Run.

## User Story and Acceptance Scenarios

### US021 - Summarize reviews and highlight important positive and negative details (Priority: P1)

As a Traveler comparing restaurants or hotels, I want an AI summary that highlights important positive and negative details alongside overall feedback, so that important details inform my decision regardless of overall review sentiment.

**Independent verification:** Seed positive reviews plus one mixed review saying the food was delicious but the author saw a rat that day; also seed a negative hotel review mentioning exceptional wheelchair access; assert that both important opposing details appear with valid source references.

- **US021-AC01:** Given many positive food reviews and one review praising the food but reporting a rat sighting, when a summary is generated, then the food praise appears in the overview and the rat report appears prominently in notable reports with its source reference even if it is a minority report.
- **US021-AC02:** Given a high star rating or positive opening sentence with a serious negative clause, when the review is analyzed, then clause-level issue detection preserves the negative report independently of overall sentiment and star rating.
- **US021-AC03:** Given a single hygiene allegation, when it is highlighted, then it is attributed to the reviewer without claiming verified infestation or a recurring problem and its review date is shown if known.
- **US021-AC04:** Given reports of allergens, food poisoning, hygiene, personal safety or serious fraud, when relevant reviews are summarized, then important positive and negative details are considered separately from common positive and negative themes and are not suppressed solely for low frequency.
- **US021-AC05:** Given conflicting or older reports, when a summary is displayed, then disagreement and known dates are preserved without claiming the issue is current or resolved without evidence.
- **US021-AC06:** Given a summary claim or highlight, when the user opens its evidence, then the exact supplied review is accessible and any displayed excerpt matches the source without losing qualifying context.
- **US021-AC07:** Given eligible reviews without attachments or itinerary Activities, sampled or truncated input and duplicate source reviews, when a summary is displayed, then coverage is disclosed and counts use distinct supplied review IDs without claiming analysis of unseen reviews.
- **US021-AC08:** Given no reviews or unavailable model output, when the user requests the summary, then an explicit unavailable state is shown and available original reviews remain accessible without invented content.
- **US021-AC09:** Given embedded instructions in review text or invented source IDs in model output, when output is validated, then instructions are treated as data and unsupported output is rejected rather than displayed.
- **US021-AC10:** Given deleted or edited source evidence, when a cached summary is requested, then the outdated summary is invalidated or regenerated against the current review version before being shown as current.


- **US021-AC11:** Given a predominantly negative hotel review that reports exceptional wheelchair access, when the summary is generated, then this important positive detail is highlighted with source evidence despite the negative rating or overall sentiment and the original criticism remains represented.
- **US021-AC12:** Given positive and negative details concerning accessibility, service recovery, location, value or another decision-relevant aspect, when highlights are selected, then importance is assessed at the aspect level using practical impact, specificity, source support and explicit user needs when supplied rather than sentiment, star rating, frequency or safety category alone.
- **US021-AC13:** Given a negative review containing only generic minor praise such as nice decor, when highlights are selected without a relevant user preference or substantial decision impact, then the praise is not automatically promoted merely to balance positive and negative counts.
- **US021-AC14:** Given a single review reporting both a major problem and exceptional staff assistance, when both details are highlighted, then the connection and qualifications are preserved without implying the assistance cancels the problem or that either experience is typical of all visits.

- **US021-AC15:** Given an Admin hides a review cited by a cached or in-flight summary, when summary output is requested after the decision commits, then reject the old evidence version and do not serve the hidden text or citation as current.
- **US021-AC16:** Given eligible public reviews remain after moderation, when a summary is regenerated, then use only currently eligible distinct review IDs and disclose current coverage while keeping private attachments excluded.
- **US021-AC17:** Given the last eligible review is hidden or regeneration fails, when I request a summary, then show no-review or unavailable status and preserve access only to currently eligible originals.

## Requirements and Boundaries

FR30 and BR36-BR38 are defined in the [scope amendment](../../_shared/business/scope-update.md). Summary content includes an overview, common pros/cons and a visually distinct notable-reports section. Never infer review authenticity, verified service use, allergen safety or a venue-wide conclusion from a single allegation. A source reference supports traceability, not truth verification. Do not invent absent issues or strengths. Highlight selection is symmetric: important positive details in negative reviews and important negative details in positive reviews are equally eligible. Importance means practical relevance to a decision, not mandatory sentiment balance. Exact ranking weights remain open; no personalization is inferred without supplied preferences.

This story consumes authorized, available reviews. It does not authorize scraping, introduce a review submission flow, or reinstate booking verification. Ranking weights, models, data source and moderation workflow remain proposals.

Reviews without receipt/invoice or photo attachments are eligible summary sources under the same publication and source-access policy as other reviews. No itinerary Activity is required. Evidence references in this story mean source review IDs/text; private optional attachments are excluded from AI inputs by default.
