# Discovery And External Contact

Scope status: **ACTIVE**. Authority:
[current product scope](../_shared/business/scope-update.md).

| Story | Goal | Status | Priority |
|---|---|---|---|
| [US019](us-019-natural-language-discovery/spec.md) | Search using natural language | ACTIVE | P1 |
| [US020](us-020-contact-establishment/spec.md) | Contact a hotel or restaurant externally | ACTIVE | P1 |

Every `us-xxx-<story>/` folder contains one story in spec.md, its plan.md, tasks.md
and a requirements checklist. Shared [data model](data-model.md),
[research](research.md) and [contract](contracts/openapi.json) apply only within
the stated scope status. Withdrawn/blocked records are traceability only, not
implementation authorization. New/replacement estimates remain pending.

See [US019 implementation and setup](implementation.md) and
[acceptance evidence](acceptance-evidence.md).

## Local application verification

US019 and US020 application acceptance are both **Partial**. US019 authenticated search, mocked provider flows, and shared Explore filter/result controls pass locally; live OpenAI/Google Places remain unverified. US020 AC01, AC02, and AC04 pass locally; AC03 is verified at the browser `tel:` boundary without real device-handler invocation. No full-story release sign-off is claimed.
