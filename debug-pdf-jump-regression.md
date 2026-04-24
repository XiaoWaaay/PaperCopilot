[OPEN] PDF jump regression debugging session

## Session
- sessionId: `pdf-jump-regression`
- scope:
  - opening or reviewing local analysis may jump PDF back to page 1
  - local analysis follow-up question should appear immediately under previous reply
  - eliminate remaining random jump paths

## Symptoms
- Reopening or reviewing local analysis can snap the PDF viewer back to the first page.
- Follow-up user questions in local analysis do not always appear immediately in the conversation flow.

## Hypotheses
1. Workspace thread/highlight updates retrigger PDF page sync or restore logic and reset viewer position.
2. Reopening local analysis indirectly triggers a highlight-focus path that scrolls the viewer to a default page.
3. `ThreadChat` optimistic messages are overwritten by stale parent props before assistant reply arrives.
4. Remaining jump regressions come from multiple concurrent page-control paths (`requestedPageNumber`, selection guard, active highlight sync).

## Evidence Plan
- Reuse and extend runtime instrumentation around PDF page sync, local-analysis open/update, and chat optimistic message flow.
- Reproduce once and correlate front-end logs with persisted state before applying a fix.

## Status
- Preparing instrumentation-only changes.
