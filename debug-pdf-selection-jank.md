[OPEN] PDF selection jank debugging session

## Session
- sessionId: `pdf-selection-jank`
- scope:
  - PDF scrolling feels janky or flashes
  - text selection feels laggy, interrupted, and error-prone

## Symptoms
- Scrolling the PDF can show short flash-like refresh behavior.
- Selecting text feels laggy and sometimes gets interrupted or fails.

## Hypotheses
1. Viewer-related React state updates are firing too frequently during scroll and selection.
2. Selection anchor and restore logic does too much work on each selection/scroll event.
3. Overlay/drawer/highlight rerenders are forcing the PDF viewer to repaint.
4. Existing jump guards and debug instrumentation add too much overhead during hot interaction paths.

## Evidence Plan
- Add runtime instrumentation around scroll, selection, overlay render, and viewer rebind frequency.
- Reproduce once and compare event density before applying a minimal performance fix.

## Status
- Preparing instrumentation-only changes.
