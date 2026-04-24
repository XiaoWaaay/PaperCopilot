[OPEN] Local analysis chat debugging session

## Session
- sessionId: `local-analysis-chat`
- scope:
  - selecting text creates local analysis but no visible model reply
  - local analysis needs collapsible messages and deletion support

## Symptoms
- After creating a local analysis from a text selection, the user does not see an obvious model reply.
- The local analysis UI lacks message folding and deletion controls.

## Hypotheses
1. The local analysis thread is created successfully but not re-bound into the workspace state/render path.
2. The drawer only renders summary blocks and hides the actual assistant/user message history.
3. The first assistant payload is malformed or normalized into an empty display state.
4. The current local analysis UI lacks conversation-management affordances, so existing messages are effectively inaccessible.

## Evidence Plan
- Instrument local-analysis creation, workspace state updates, drawer render selection, and thread/message mapping.
- Reproduce once and compare runtime logs with persisted database state.

## Status
- Preparing instrumentation-only changes.
