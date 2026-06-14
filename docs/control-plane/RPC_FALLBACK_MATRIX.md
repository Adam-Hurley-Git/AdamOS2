# RPC Fallback Matrix

This file prevents “SDK-first” from becoming vague.

## Rule
Use SDK/runtime/session primitives by default.

Use raw RPC only when:

1. the needed capability is not exposed cleanly through the SDK/runtime layer yet
2. the fallback is isolated behind a backend service boundary
3. the fallback is documented here with an owner and exit condition

## Current Implementation Status

The backend now uses an SDK-runtime primary path for session lifecycle, prompting, model control, and base event streaming via `server/src/runtime/sdk-runtime-manager.ts`.

However, the browser protocol is still in a compatibility phase: much of the app still consumes transcript-oriented session sync plus raw `agent_event` passthrough. Legacy subprocess RPC files also remain in the repo as an explicit fallback/archive boundary.

## Initial Capability Matrix

| Capability | Primary Path | RPC Allowed? | Notes / Exit Condition |
|---|---|---:|---|
| Session create/switch/fork/clone lifecycle | SDK runtime | No by default | Use `AgentSessionRuntime` unless a verified SDK gap is found |
| Prompt/stream/steer/follow-up/abort | SDK session | No by default | Use `AgentSession` queueing/event model |
| Model/thinking control | SDK session / model registry | No by default | Use SDK primitives |
| Skills/templates/resource discovery | SDK/default or custom resource loader | No by default | Product catalogs built on SDK/resource loader |
| Extension binding | SDK session + extension runtime | No by default | Use runtime/session rebinding |
| Extension UI bridging | SDK/runtime + web bridge | Maybe | RPC-style sub-protocol may inform payload shape, but backend ownership stays in our app layer; do not make subprocess RPC the browser UI transport default |
| Raw process isolation use case | RPC subprocess path | Yes | Only for explicitly isolated runs or diagnostics |
| Unknown/undocumented SDK gap | Temporary RPC adapter | Yes | Must add a tracked issue and exit condition before merging |

## Required Per-Fallback Metadata

Any accepted RPC fallback must document:

- capability name
- owning backend module
- reason SDK path is insufficient today
- user-visible scope of the fallback
- tests covering the fallback boundary
- exit condition for removing the fallback
