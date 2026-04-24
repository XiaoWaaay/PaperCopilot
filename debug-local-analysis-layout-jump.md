[OPEN] Local analysis layout/jump debugging session

## Session
- sessionId: `local-analysis-layout-jump`
- scope:
  - local analysis reply causes PDF to jump back to page 1
  - local analysis should read like chat-style Q&A
  - local analysis drawer should support width and height resizing

## Symptoms
- After local analysis receives an AI reply, the PDF view jumps back to the paper's first page.
- The local analysis content is split into summary blocks and follow-up chat, instead of a unified conversational flow.
- The drawer supports width resizing only; height cannot be stretched vertically.

## Hypotheses
1. Local-analysis thread updates trigger the PDF selection restoration path and reset viewer position.
2. Drawer-related state updates cause a viewer/container rebind that snaps PDF scroll to top.
3. The current local-analysis UI intentionally separates the first AI summary from the chat stream, causing the non-chat appearance.
4. Drawer resizing is width-only because no vertical drag state or height persistence exists.

## Evidence Plan
- Instrument local-analysis render/update path and PDF selection restore path.
- Reproduce once to confirm what state update triggers the jump.
- Apply minimal fix after evidence identifies the exact reset source.

## Status
- Preparing instrumentation-only changes.
