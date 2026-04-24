[OPEN] PDF scroll/jump debugging session

## Session
- sessionId: `pdf-scroll-jump`
- scope:
  - thumbnail click should jump immediately
  - pdf should scroll continuously
  - closing or submitting selection popup must not jump to page 1

## Symptoms
- Clicking a thumbnail does not reliably navigate to the target page.
- The PDF view cannot scroll naturally through the whole document.
- After submit or cancel on the selection popup, the reader jumps back to page 1.

## Hypotheses
1. The library viewer container and the page shell both own scroll, causing conflicting scroll targets.
2. Thumbnail clicks update page state, but the actual viewer scroll target is missing or blocked by overlay layout.
3. Selection cleanup resets the viewer container scroll position to `0`, which returns the PDF to page 1.
4. A page-sync effect writes stale `pageNumber` or `requestedPageNumber` after selection/popup close.

## Evidence Plan
- Add runtime instrumentation around:
  - thumbnail click
  - `navigateToPage`
  - viewer scroll updates
  - selection open
  - selection close
  - popup submit/cancel
  - requested page effect
- Reproduce on the running app and compare pre-fix/post-fix logs.

## Status
- Waiting for instrumentation deployment and reproduction logs.
