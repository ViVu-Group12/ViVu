# Tasks for US001

Status: Local implementation and fixture acceptance complete; live providers Pending. Follow [plan](plan.md) and [approved design](../rebuild-design.md).
US001 T003 owns shared setup; US002 consumes it.

- [x] T003 [US001] Shared setup, policy, crypto, migration and registration API. Trace: US001-AC01-AC06.
- [x] T004 [US001] Registration and verification UI. Trace: US001-AC01-AC10.
- [x] T005 [US001] Fresh acceptance and evidence. Trace: US001-AC01-AC10.
- [x] T090 [US001] Optimistic email challenge lifecycle and concurrency. Trace: US001-AC07-AC10.
- [x] T091 [US001] Gmail/preview adapters and delivery failure safety. Trace: US001-AC07, AC10.
- [x] T092 [US001] Verification/resend browser and accessibility checks. Trace: US001-AC07-AC10.

Run real-PostgreSQL, existing Trip and browser suites; record source hash, actual
commands/results and each criterion before marking tasks complete.

Acceptance evidence: [fresh acceptance evidence](../acceptance-evidence.md). Live Gmail/Google and remote CI remain explicitly Pending/Not Run.
