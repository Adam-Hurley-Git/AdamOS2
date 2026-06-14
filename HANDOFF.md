# Handoff — 2026-06-15

## What just happened

Wave 1 — Orchestration Foundation (per `TASKS.md`) was built end-to-end this
session, driven by sonnet subagents with this session acting as
planner/integrator. Result: clean `tsc`, 33/33 tests passing, server boots,
existing chat/session WS flows untouched.

New modules (all under `server/src/`):
- `providers/provider-policy-manager.ts` + `providers/types.ts` — role→model
  routing, fallback chains, circuit breaker (closed/open/half-open).
- `orchestration/run-graph.ts` — run records, parent/child lineage, state
  machine (`queued → active → {waiting_for_input, waiting_for_parent,
  completed, failed, cancelled}`).
- `orchestration/agent-manager.ts` — multi-agent registry over Pi sessions,
  `createAgent(role, opts)` / `runTask(agentId, objective, opts)`, depends on
  a narrow `AgentRuntime` interface (satisfied structurally by
  `SdkRuntimeManager` — no adapter needed).
- `orchestration/orchestration-executor.ts` — recursive executor for
  `task` / `chain` / `parallel` `OrchestrationNode`s, `{previous}` evidence
  substitution, fan-out/fan-in.
- `orchestration/types.ts` — re-exports Wave 1 DTOs from
  `shared/control-plane-schema.ts` + server-internal `AgentRole`,
  `OrchestrationExecutionHandle`.

Protocol (`shared/control-plane-schema.ts`):
- New `BrowserCommand`s: `orchestrate`, `list_agents`, `list_runs`,
  `list_policies`, `terminate_agent`.
- New `ServerMessage`s: `agents_list`, `runs_list`, `policies_list`.
- New `ControlPlaneEvent` domains: `orchestration` (`run_created`,
  `run_updated`, `run_completed`, `agent_status`), `provider`
  (`model_resolved`, `circuit_state_changed`).

`server/src/index.ts` instantiates all four modules at module scope, bridges
their events to `broadcast()` (new `SessionManager.broadcast()` method,
reuses existing client set) as `control_plane_event` messages, and handles
the five new `BrowserCommand`s.

Tests: `server/src/test/{provider-policy-manager,run-graph,agent-manager,
orchestration-executor}.test.ts` (27 new tests total, using fake
`AgentRuntime` — no real Pi process spawned).

`TASKS.md` has been updated to check off everything completed, with inline
notes on the three items below that are intentionally partial.

## Known gaps / intentional shortcuts (read before continuing)

1. **`model_resolved` event is defined but never emitted.** `ProviderPolicyManager.resolveModel()`
   is called synchronously inside `AgentManager.runTask` but the result isn't
   surfaced as an event — only `circuit_state_changed` is wired. If the
   provider panel (Wave 2C) needs "why this model was picked" per run, either
   emit `model_resolved` from `AgentManager.runTask` (needs an `EventEmitter`
   hookup there) or have the UI read it off `RunRecord` (consider adding
   `ModelResolution` to `RunRecord` in the shared schema instead of a
   separate event — probably simpler).

2. **`OrchestrationRequest.async` is a no-op inside `OrchestrationExecutor`.**
   `execute()` always runs to completion; the server's `orchestrate` handler
   always fire-and-forgets it regardless of the flag. This satisfies "doesn't
   block the WS loop" but there's no `OrchestrationExecutionHandle` /
   `rootRunId` returned synchronously, so a client can't immediately learn
   the root run id of an orchestration it just kicked off — it has to wait
   for the first `run_created` event and infer it (root = run with no
   `parentRunId` matching the request's `cwd`/timing). If Wave 2's
   orchestration launch UI needs a synchronous `rootRunId`, that's the thing
   to fix — likely smallest fix is to pre-generate a `runId` via
   `crypto.randomUUID()` in the WS handler, pass it through
   `OrchestrationRequest` as `request.root`'s first task's `runId` (would
   need `RunGraph.createRun`'s existing `runId?` override threaded through
   `AgentManager.runTask` → `OrchestrationExecutor`), and return it to the
   client immediately.

3. **Live per-turn events (tool calls, streaming text) during a `runTask`
   aren't forwarded to RunGraph/UI** — only state transitions
   (`active`/`completed`/`failed`) and the final summary are. `agent_status`
   events fire on state changes, not on every token. If the orchestration
   panel needs to show live "agent is doing X" detail mid-run, AgentManager's
   `onEvent` callback (currently just buffers assistant text for the summary)
   would need to also re-emit a lighter-weight progress event.

4. **Provider/circuit events use `sessionPath: ''`** as a "global event"
   sentinel on `control_plane_event` — there's no existing convention for
   non-session-scoped events in the protocol. If the frontend's event router
   keys strictly on `sessionPath` to dispatch to a session's store slice,
   `''` will need explicit handling (route to a global/provider store
   regardless of "current session").

## What's next

Two real options for the next session — pick based on what's more valuable
to validate first:

### Option A: Wave 1A (SDK Runtime Backend hardening) — re-scope first
`TASKS.md` 1A items were never scoped into a concrete task this session
(everything else was prioritized). Before just diving in, re-assess against
`server/src/runtime/sdk-runtime-manager.ts` as it exists today — some of
"route new/switch/fork/clone through runtime APIs" may already be
substantially done (the existing `prompt`/`createSession`/`forkSession`
methods are already used by `index.ts`'s existing cases). The real open
question is "runtime service-composition ownership (auth, models, settings,
resource loading)" and "typed control-plane events beyond raw agent_event
passthrough" — read `docs/control-plane/ARCHITECTURE_SPEC.md` +
`RPC_FALLBACK_MATRIX.md` for what's actually missing vs. already covered by
this session's `orchestration`/`provider` event domains.

### Option B: Wave 2A (Frontend domain state split) — start consuming Wave 1
Per `TASKS.md` Wave 2A: split `piStore` into domain slices
(`orchestrationStore.ts`, `providerStore.ts`, `catalogStore.ts`), wire the
new `agents_list`/`runs_list`/`policies_list` messages and
`orchestration`/`provider` `control_plane_event`s into
`orchestrationStore`/`providerStore`. This is the first point where Wave 1
gets exercised against a real UI and real Pi runtime (not fakes) — likely to
surface gaps #2 and #3 above concretely. Recommend starting here if the goal
is "see orchestration work end-to-end in the browser" sooner.

Either way: keep using sonnet subagents for implementation with this session
as planner — same pattern as Wave 1 (read the dependency's actual public API
from the file before writing the subagent prompt, verify with `tsc --noEmit`
+ `npm test` after each module, run the full suite again after wiring).

## Quick orientation for next session

- Read `TASKS.md` (updated), `docs/control-plane/RESOURCE_AND_ORCHESTRATION_SPEC.md`
  section 3 (orchestration patterns) and section 4 (provider policy) for the
  conceptual model behind what was just built.
- All Wave 1 backend modules + tests are in `server/src/{orchestration,providers}/`
  and `server/src/test/`.
- Protocol contracts: `shared/control-plane-schema.ts` (lines ~71-315 are all
  new from this session).
- Server wiring: `server/src/index.ts` (new orchestration instantiation +
  event bridging near top, new `BrowserCommand` cases near bottom of
  `handleCommand`).
- Run `npx tsc --noEmit` and `npm test` from `server/` to confirm baseline
  before starting new work.
