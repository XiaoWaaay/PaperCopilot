[OPEN] Chat panel load debugging session

## Session
- sessionId: `chat-panel-load`
- scope:
  - clicking the free chat panel shows "This page couldn't load"
  - panel may freeze immediately on open

## Symptoms
- Opening the free chat panel crashes the page-level client rendering.
- The page shows "This page couldn’t load. Reload to try again, or go back."

## Hypotheses
1. Auto-draft creation in the chat panel causes a parent-child state feedback loop.
2. Temp conversation bootstrapping triggers a bad render/update order in `ThreadChat`.
3. Chat side panel assumes non-empty thread data and crashes on an empty/null state.
4. The deployed client bundle for the chat path contains a runtime error not visible in static analysis.

## Evidence Plan
- Add runtime instrumentation around chat panel mount, auto-draft creation, thread sync, and selected thread resolution.
- Reproduce on deployed site and inspect captured logs before any logic fix.

## Status
- Preparing instrumentation-only changes.
