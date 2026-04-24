[OPEN] PDF random jump debugging session

## Session
- sessionId: `pdf-random-jump`
- scope:
  - PDF sometimes jumps unpredictably without a clear user action
  - need to stabilize all remaining jump paths

## Symptoms
- The PDF viewer still jumps unpredictably in some cases.
- The trigger is not always obvious from the UI and may happen after delayed async updates.

## Hypotheses
1. Multiple page-control paths are racing and occasionally overwrite each other.
2. Some false `page 1 / scrollTop 0` events still escape the current guard windows.
3. A viewer/highlighter re-mount resets internal page state to 1 and gets committed.
4. Async state updates such as local-analysis writes, highlight recomputation, or layout changes indirectly trigger the jump.

## Evidence Plan
- Correlate all existing debug streams and extend instrumentation only where event causality is still ambiguous.
- Reproduce once more and match jump timing against page sync, highlight state, and layout state.

## Status
- Collecting cross-stream runtime evidence.
