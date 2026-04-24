[OPEN] PDF reader regression debugging session

## Session
- sessionId: `pdf-reader-regression`
- scope:
  - paper scroll jumps back to the top
  - thumbnail click returns to page 1 instead of target page
  - selection popup open/close returns to page 1 top

## Symptoms
- Manual scrolling advances briefly, then snaps back to page 1/top.
- Clicking any thumbnail may momentarily jump, then returns to page 1.
- Opening or closing selection popup can reset the reader to page 1/top.

## Hypotheses
1. Cross-page scroll state sync re-renders the viewer and resets internal page state.
2. Thumbnail navigation works first, then a secondary effect overwrites the viewer back to page 1.
3. Selection cleanup triggers viewer re-layout, and custom restore code re-applies stale state.
4. At least one of `utilsRef`, `requestedPageNumber`, or active-highlight syncing is issuing an unintended extra jump.

## Evidence Plan
- Reuse current runtime instrumentation.
- Pull latest logs after each reproduction.
- Only modify logic after evidence identifies the exact reset source.

## Status
- Collecting evidence from current deployed build.
