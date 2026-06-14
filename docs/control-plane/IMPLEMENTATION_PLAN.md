# Implementation Plan — 3-Wave Build

**Updated**: 2026-06-15

## 1. Goal

Convert the current Pi WebUI prototype into a lightweight Pi agent control plane with:
- multi-agent orchestration (chains, parallel, fan-out)
- multi-provider model routing with fallback chains
- run graph visibility
- resource catalogs
- all grounded in Pi SDK primitives

## 2. Migration Strategy

**Incremental strangler migration in 3 waves.**

1. Keep the current app functioning throughout
2. Add new backend domain modules behind the existing WebSocket protocol
3. Expand the frontend incrementally with new panels/surfaces
4. Retire prototype-only assumptions once new domains cover them

**Non-strategy**: do not pause everything for a full rewrite.

## 3. What Already Exists

Work completed in prior sessions:

**Infrastructure** (done):
- Shared control-plane schema (`shared/control-plane-schema.ts`)
- SDK runtime manager (`server/src/runtime/sdk-runtime-manager.ts`)
- Runtime event adapter (`server/src/runtime/runtime-event-adapter.ts`)
- Legacy runtime separation (`server/src/runtime/legacy-runtime-manager.ts`)
- RPC fallback inventory (`server/src/runtime/rpc-fallbacks.ts`)
- Runtime service composition scaffolding (`server/src/runtime/runtime-services.ts`)
- Session sidecar with read/write helpers (`server/src/sessions/session-sidecar.ts`)
- Frontend control-plane store foundation (`app/src/store/controlPlaneStore.ts`)
- Protocol/runtime transport metadata in WebSocket init
- Backend regression tests for sidecar and session parsing

**Partially done**:
- SDK event → browser protocol translation (compatibility-shaped, not full control-plane events)
- Session DTOs with fork lineage and richer indexing metadata
- Frontend still consumes transcript-oriented session sync + raw agent_event passthrough

## 4. Wave 1 — Orchestration Foundation

**Goal**: Add the three core new backend modules (AgentManager, ProviderPolicyManager, RunGraph) and the orchestration executor. Complete the SDK runtime backend.

### 1A. Finish SDK Runtime Backend
- Route new/switch/fork/clone through runtime APIs (not compatibility shims)
- Define and implement runtime service composition for auth, models, settings, resource loading
- Complete protocol: promote typed control-plane events beyond raw agent_event passthrough

Files to change:
- `server/src/runtime/sdk-runtime-manager.ts`
- `server/src/runtime/runtime-services.ts`
- `server/src/index.ts` (command routing)
- `shared/control-plane-schema.ts` (new event types)

### 1B. AgentManager
- Create/track/terminate Pi sessions as named agents
- Agent registry: id, role, session, model policy, status
- Event forwarding from managed sessions to RunGraph
- Status snapshots for UI

Files to add:
- `server/src/orchestration/agent-manager.ts`

### 1C. Provider Policy Manager
- Role-to-model mapping (stored as data)
- Fallback chain resolution
- Circuit breaker per provider (failure count, trip, cooldown, half-open probe)
- "Why this model" reasoning for UI

Files to add:
- `server/src/providers/provider-policy-manager.ts`
- `server/src/providers/types.ts`

### 1D. Run Graph + Orchestration Executor
- Run record CRUD with parent/child lineage
- Run state machine (queued → active → completed/failed)
- Orchestration executor: single, chain, parallel, fan-out/fan-in, async
- Evidence handoff between chain steps
- Orchestration events for the protocol (run_created, run_updated, run_completed)

Files to add:
- `server/src/orchestration/run-graph.ts`
- `server/src/orchestration/orchestration-executor.ts`
- `server/src/orchestration/types.ts`

### 1E. Protocol Expansion
- Add orchestration event family to WebSocket protocol
- Add provider/model policy events
- Keep backward-compatible chat messages working

Files to change:
- `shared/control-plane-schema.ts`
- `server/src/index.ts`
- `app/src/lib/wsAdapter.ts`

### Wave 1 Acceptance
- [ ] Backend can create multiple agent sessions with different roles
- [ ] Backend can execute a chain (scout → planner → worker → reviewer)
- [ ] Backend resolves model per role using policy, with fallback
- [ ] Run graph tracks parent/child runs with status
- [ ] Protocol emits typed orchestration and provider events
- [ ] Existing chat/session UX still works

---

## 5. Wave 2 — UI Control Surfaces

**Goal**: Bring orchestration, provider control, and runtime inspection to the frontend.

### 2A. Frontend State Reorganization
- Split piStore into domain slices (session, runtime, orchestration, catalog, extension, provider)
- Wire new protocol events to appropriate stores
- Keep chat/session UI working during reorganization

Files to change:
- `app/src/store/piStore.ts` (split)
- `app/src/store/controlPlaneStore.ts` (expand)

Files to add:
- `app/src/store/orchestrationStore.ts`
- `app/src/store/providerStore.ts`
- `app/src/store/catalogStore.ts`

### 2B. Orchestration Panel
- Run graph visualization (tree/DAG of runs)
- Agent status cards (role, model, state)
- Run detail view (objective, evidence, result, timing)
- Pending decisions display
- Launch orchestration from UI

Files to add:
- `app/src/features/orchestration/OrchestrationPanel.tsx`
- `app/src/features/orchestration/RunGraph.tsx`
- `app/src/features/orchestration/AgentCard.tsx`
- `app/src/features/orchestration/RunDetail.tsx`

### 2C. Provider/Model Panel
- Model inventory across providers
- Active policies and role mappings
- Provider health (circuit breaker state)
- Fallback chain visualization
- Per-run "why this model" display

Files to add:
- `app/src/features/providers/ProviderPanel.tsx`
- `app/src/features/providers/PolicyEditor.tsx`
- `app/src/features/providers/ProviderHealth.tsx`

### 2D. Runtime Inspector
- Active model and thinking state
- Queue state, compaction state, retry state
- Runtime health/diagnostics
- Session metadata enrichment

Files to add:
- `app/src/features/runtime/RuntimeInspector.tsx`

### 2E. Session Domain Completion
- Fill remaining session metadata (model, thinking, queue, compaction, retry, resource assignments)
- Separate live runtime session state from historical JSONL read models
- Richer session sidebar summaries

Files to change:
- `server/src/sessions/session-sidecar.ts`
- `server/src/session-manager.ts`

### 2F. Extension Bridge
- Backend extension UI bridge for web-safe methods
- Frontend extension dialog host
- Browser-safe notification/status handling
- Explicit degraded/unsupported TUI behavior

Files to add:
- `server/src/extensions/extension-bridge.ts`
- `app/src/features/extensions/ExtensionHost.tsx`

### Wave 2 Acceptance
- [ ] Frontend shows orchestration panel with run graph
- [ ] Frontend shows provider panel with policies and health
- [ ] Runtime inspector shows live runtime state
- [ ] Session sidebar shows enriched metadata
- [ ] Extension dialogs work in browser
- [ ] State is cleanly split into domain slices

---

## 6. Wave 3 — Resource Catalogs + Polish

**Goal**: Complete the resource management layer, add agent profiles, and harden.

### 3A. Resource Catalogs
- Skills catalog service and UI
- Prompt templates catalog service and UI
- Extensions catalog service and UI
- Packages catalog service and UI

Files to add:
- `server/src/catalog/catalog-service.ts`
- `server/src/catalog/types.ts`
- `app/src/features/catalog/CatalogPanel.tsx`
- `app/src/features/catalog/SkillsList.tsx`
- `app/src/features/catalog/TemplatesList.tsx`
- `app/src/features/catalog/ExtensionsList.tsx`
- `app/src/features/catalog/PackagesList.tsx`

### 3B. Personalities and Context Policies
- Personality CRUD and storage
- Context policy CRUD and storage
- Session assignment UI
- Compile-down to Pi primitives

Files to add:
- `server/src/catalog/personality-service.ts`
- `server/src/catalog/context-policy-service.ts`
- `app/src/features/catalog/PersonalityEditor.tsx`
- `app/src/features/catalog/ContextPolicyEditor.tsx`

### 3C. Agent Profiles
- Agent profile CRUD (role + personality + model policy + context policy)
- Integration with AgentManager and orchestration executor
- UI for managing agent profiles

Files to add:
- `server/src/catalog/agent-profile-service.ts`
- `app/src/features/catalog/AgentProfileEditor.tsx`

### 3D. Tests and Hardening
- AgentManager tests (create, track, terminate, concurrent)
- ProviderPolicyManager tests (routing, fallback, circuit breaker)
- RunGraph tests (CRUD, state transitions, lineage)
- Orchestration executor tests (chain, parallel, fan-out)
- Frontend protocol/state tests
- Session sidecar reconciliation tests
- Reconnect regression tests

Files to add:
- `server/src/test/agent-manager.test.ts`
- `server/src/test/provider-policy.test.ts`
- `server/src/test/run-graph.test.ts`
- `server/src/test/orchestration-executor.test.ts`
- `app/src/test/protocol.test.ts`

### 3E. Final Tightening
- Re-audit docs against actual implementation
- Remove prototype-only code paths
- Mark remaining RPC fallback paths
- Run product acceptance checklist

### Wave 3 Acceptance
- [ ] Resource catalogs are browsable and inspectable in UI
- [ ] Personalities and context policies can be created and assigned
- [ ] Agent profiles integrate with orchestration
- [ ] Critical flows have test coverage
- [ ] Docs match implementation
- [ ] Product acceptance criteria from NORTH_STAR all pass

---

## 7. Cross-Cutting Rules

### SDK-first
Use Pi SDK runtime/session APIs as the default backend path.

### Protocol-first contracts
Shared DTOs/events in `shared/control-plane-schema.ts` before domain code diverges.

### Keep migration safe
Preserve current chat/session flows while expanding.

### Separate live truth from history
SDK runtime/session state is live truth. JSONL files are historical read models. Sidecars are derived metadata.

### Resource honesty
Every product abstraction compiles to real Pi primitives.

### Lightweight modules
One file per domain module. Readable in one sitting. No deep class hierarchies.

---

## 8. Definition of Success

This plan succeeds when:
- the current prototype is preserved, not thrown away
- Pi docs remain the basis of technical decisions
- the end result is a real control plane with agent orchestration
- multi-provider routing is visible and controllable
- the system is maintainable by a single developer across sessions
