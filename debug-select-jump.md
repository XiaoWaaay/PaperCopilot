[OPEN] Selection jump debugging session

## Session
- sessionId: `select-jump`
- scope:
  - selecting text may still trigger unexpected PDF jumps
  - stabilize all selection-related jump paths

## Symptoms
- Selecting a text range can still cause the PDF viewer to jump unexpectedly.
- The jump may happen during selection start, tip open/close, or related viewer reflow.

## Hypotheses
1. The viewer emits a false `page 1 / scrollTop 0` event during selection and it is still committed.
2. Selection tip open/close causes viewer/container reflow and triggers bad page sync.
3. The locked page or scroll position used for restore is overwritten in a race condition.
4. Existing jump guards do not cover one selection-specific timing path.

## Evidence Plan
- Add runtime instrumentation around selection start, tip lifecycle, viewer scroll/page sync, and restore paths.
- Reproduce once and compare event order before applying a minimal fix.

## Status
- Preparing instrumentation-only changes.
