# Control Plane — Execution Checklist

**Updated**: 2026-06-15

This is the active execution checklist organized by the 3-wave build plan.

## Completed Work

### Phase 0 — Docs and Workspace Reset
- [x] Archive conflicting RPC-prototype docs
- [x] Publish active project instructions (CLAUDE.md)
- [x] Publish north star (NORTH_STAR.md)
- [x] Publish architecture/resource/plan docs
- [x] Review and tighten docs after implementation discoveries
- [x] Rewrite docs to incorporate nanobot/OpenClaw/pi-subagents patterns (2026-06-15)

### Infrastructure (done)
- [x] Add shared control-plane schema (`shared/control-plane-schema.ts`)
- [x] Add RPC fallback matrix (`docs/control-plane/RPC_FALLBACK_MATRIX.md`)
- [x] Define sidecar metadata location/keying rules
- [x] Add SDK runtime manager (`server/src/runtime/sdk-runtime-manager.ts`)
- [x] Create runtime factory around `createAgentSessionRuntime()`
- [x] Bind current `runtime.session` safely
- [x] Rebind subscribers after session replacement
- [x] Rebind extensions after session replacement
- [x] Translate SDK events into current browser protocol initially
- [x] Add protocol versioning / domain event expansion path
- [x] Add basic session DTOs (identity, lineage, counts, UI metadata)
- [x] Add fork/clone lineage tracking
- [x] Add sidecar read/write helpers
- [x] Add runtime event adapter scaffolding
- [x] Add frontend control-plane store foundation
- [x] Add backend sidecar/session-index tests

---

## Wave 1 — Orchestration Foundation

### 1A. Finish SDK Runtime Backend — DONE
- [x] Route new/switch/fork/clone through runtime APIs
- [x] Define runtime service-composition ownership (auth, models, settings, resource loading)
- [x] Implement runtime service composition
- [x] Promote typed control-plane events beyond raw agent_event passthrough

### 1B. Agent Manager — DONE (2026-06-15)
- [x] Create `server/src/orchestration/agent-manager.ts`
- [x] Implement agent session creation (Pi session per agent)
- [x] Implement agent registry (id, role, session, model policy, status)
- [x] Implement agent status tracking and snapshots
- [x] Implement agent termination and cleanup
- [ ] Forward managed session events to RunGraph — NOT DONE: `runTask` records run
      start/completion in RunGraph itself, but live per-turn agent session events
      (tool calls, streaming text, etc.) are not yet forwarded to RunGraph/UI during
      an in-flight run. Revisit if the orchestration panel needs live run progress
      beyond state transitions.

### 1C. Provider Policy Manager — DONE (2026-06-15)
- [x] Create `server/src/providers/provider-policy-manager.ts`
- [x] Implement role-to-model mapping (data-driven policies)
- [x] Implement fallback chain resolution
- [x] Implement circuit breaker (failure threshold, cooldown, half-open probe)
- [x] Implement "why this model" reasoning for UI (`ModelResolution.reason` + `attempts`)
- [x] Create `server/src/providers/types.ts`

### 1D. Run Graph + Orchestration Executor — DONE (2026-06-15)
- [x] Create `server/src/orchestration/run-graph.ts`
- [x] Implement run record CRUD with parent/child lineage
- [x] Implement run state machine (queued -> active -> completed/failed)
- [x] Create `server/src/orchestration/orchestration-executor.ts`
- [x] Implement single-task execution
- [x] Implement chain execution with evidence handoff (`{previous}` substitution)
- [x] Implement parallel execution with concurrency control
- [x] Implement fan-out/fan-in execution (parallel branches fan-in evidence to next chain step)
- [ ] Implement background/async execution — PARTIAL: `OrchestrationRequest.async` is
      accepted but not acted on by `OrchestrationExecutor` itself. The server's
      `orchestrate` WS handler always fire-and-forgets `execute()` (doesn't await),
      so async behavior is achieved at the wiring layer, not the executor. Revisit
      if a true cancellable/handle-based async API is needed (see HANDOFF.md).
- [x] Create `server/src/orchestration/types.ts`

### 1E. Protocol Expansion — DONE (2026-06-15)
- [x] Add orchestration events to shared schema (run_created, run_updated, run_completed, agent_status)
- [x] Add provider/model policy events to shared schema (`model_resolved` is now
      emitted from `AgentManager.runTask`, alongside circuit health updates)
- [x] Wire orchestration events through WebSocket protocol
- [x] Verify backward-compatible chat messages still work (tsc clean, 33/33 tests pass,
      server boots; existing BrowserCommand cases unchanged)

### Wave 1 Checkpoint
- [x] Can create multiple agent sessions with different roles
- [x] Can execute a chain (scout -> planner -> worker -> reviewer) — proven via
      orchestration-executor tests with fake runtime; NOT yet exercised against a
      real Pi runtime or from the UI (no UI exists yet — Wave 2)
- [x] Model is resolved per role using policy with fallback
- [x] Run graph tracks parent/child runs with status
- [x] Protocol emits typed orchestration and provider events
- [x] Existing chat/session UX still works

---

## Wave 2 — UI Control Surfaces

### 2A. Frontend State Reorganization
- [x] Split piStore into domain slices
- [x] Create `app/src/store/orchestrationStore.ts`
- [x] Create `app/src/store/providerStore.ts`
- [x] Create `app/src/store/catalogStore.ts`
- [x] Wire new protocol events to domain stores
- [x] Verify chat/session UI works during reorganization

### 2B. Orchestration Panel
- [x] Create `app/src/features/orchestration/OrchestrationPanel.tsx`
- [x] Create run graph visualization component
- [x] Create agent status card component
- [x] Create run detail view
- [ ] Create pending decisions display
- [x] Create orchestration launch UI

### 2C. Provider/Model Panel
- [x] Create `app/src/features/providers/ProviderPanel.tsx`
- [ ] Create model inventory display
- [x] Create policy editor
- [x] Create provider health display (circuit breaker state)
- [x] Create per-run "why this model" display

### 2D. Runtime Inspector
- [x] Create `app/src/features/runtime/RuntimeInspector.tsx`
- [x] Show active model, thinking, queue, compaction, retry state
- [x] Show runtime health/diagnostics

### 2E. Session Domain Completion
- [ ] Fill remaining session metadata (model, thinking, queue, compaction, retry, resource assignments)
- [ ] Separate live runtime session state from historical JSONL read models
- [x] Add richer session sidebar summaries

### 2F. Extension Bridge
- [x] Create `server/src/extensions/extension-bridge.ts`
- [x] Create `app/src/features/extensions/ExtensionHost.tsx`
- [x] Implement browser-safe dialog handling (select, confirm, input, editor)
- [x] Implement notification/status handling
- [x] Surface unsupported TUI-only behaviors explicitly

### Wave 2 Checkpoint
- [x] Orchestration panel shows run graph with agent status
- [x] Provider panel shows policies, health, and fallback state
- [x] Runtime inspector shows live state
- [x] Session sidebar shows enriched metadata
- [x] Extension dialogs work in browser
- [x] State is cleanly split into domain slices

---

## Wave 3 — Resource Catalogs + Polish

### 3A. Resource Catalogs
- [x] Create `server/src/catalog/catalog-service.ts`
- [x] Implement skills catalog (discover, list, inspect)
- [x] Implement prompt templates catalog
- [x] Implement extensions catalog
- [x] Implement packages catalog
- [x] Create catalog UI components

### 3B. Personalities and Context Policies
- [x] Create `server/src/catalog/personality-service.ts`
- [x] Create `server/src/catalog/context-policy-service.ts`
- [x] Implement personality CRUD and compile-down to Pi primitives
- [x] Implement context policy CRUD
- [ ] Create personality editor UI
- [ ] Create context policy editor UI
- [ ] Implement session assignment UI

### 3C. Agent Profiles
- [x] Create `server/src/catalog/agent-profile-service.ts`
- [x] Implement agent profile CRUD (role + personality + model policy + context policy)
- [x] Integrate with AgentManager and orchestration executor
- [ ] Create agent profile editor UI

### 3D. Tests and Hardening
- [ ] AgentManager tests (create, track, terminate, concurrent)
- [ ] ProviderPolicyManager tests (routing, fallback, circuit breaker)
- [ ] RunGraph tests (CRUD, state transitions, lineage)
- [ ] Orchestration executor tests (chain, parallel, fan-out)
- [ ] Frontend protocol/state tests
- [ ] Session sidecar reconciliation tests
- [ ] Reconnect regression tests

### 3E. Final Tightening
- [ ] Re-audit docs against actual implementation
- [ ] Remove prototype-only code paths
- [ ] Mark remaining RPC fallback paths
- [ ] Run product acceptance checklist from NORTH_STAR.md

### Wave 3 Checkpoint
- [x] Resource catalogs browsable in UI
- [ ] Personalities and context policies creatable and assignable
- [ ] Agent profiles integrate with orchestration
- [ ] Critical flows have test coverage
- [ ] All NORTH_STAR acceptance criteria pass
