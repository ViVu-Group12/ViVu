# Review Summarization Data Model

ReviewEvidence: stable id, establishmentId, source identity, source locator, original text, optional rating, optional publishedAt, retrievedAt and version. Source access must follow the source policy; no Booking linkage or verified-purchase badge is implied.

ReviewSummary: establishmentId, reviewSetVersion, generatedAt, analyzedReviewCount, availableReviewCount when known, coverage description, overview, pros, cons and notableReports. Every claim/theme has source review IDs. NotableReport has category, attributed statement and evidence references with optional exact excerpt and review date. Distinct review IDs define counts; missing dates/counts remain unknown.

Separate report importance from occurrence frequency and overall sentiment. Proposed categories: hygiene, allergen, foodborne-illness report, personal safety, serious fraud and other consequential experience. Reports are reviewer allegations, not established facts. Invalidated evidence invalidates cached derivatives.


## Aspect-level importance in both directions

NotableReport is a neutral detail container, not exclusively a negative alert. Add aspect, polarity (positive, negative or mixed), importanceRationale and optional relevanceToExplicitPreference alongside evidence references. Suggested aspects extend to accessibility, service recovery, location, value, facilities and distinctive experiences as well as safety. UI labels and styling must distinguish strengths, concerns and mixed details instead of using warning styling for every highlight.

Assess practical decision impact, specificity and evidence independently of the review's overall sentiment and star rating. Low-frequency important positives and negatives are both eligible. A generic minor compliment is not automatically important. Do not impose equal positive/negative counts or treat positive details as offsetting serious concerns. Numeric thresholds and ranking weights remain proposals.


ReviewEvidence contains authorized source review text for citations, not receipt/invoice or photo uploads. Eligible reviews without attachments or itinerary Activities remain summary inputs. ReviewEvidenceAsset and ReviewAttachment are separate optional, private submission artifacts and are excluded from model input by default.

US027 advances reviewSetVersion when visibility changes. Validate the version both for cached reads and before returning in-flight generation. Ineligible source text/citations must not be returned as current. Restoration includes a review only if otherwise publication-eligible. See [Admin model](../admin-moderation/data-model.md).
