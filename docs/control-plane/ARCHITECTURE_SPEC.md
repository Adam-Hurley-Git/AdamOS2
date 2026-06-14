# Architecture Spec — Pi Control Plane

**Updated**: 2026-06-15

## 1. Product Shape

A **single-user localhost-first Pi control plane** — the primary browser UI for:

- sessions and live chat/streaming
- agent lifecycle management and orchestration
- multi-provider model routing and control
- skills, prompt templates, packages, extensions
- personalities and context policies
- runtime diagnostics and extension interactions

## 2. Top-Level Architecture

```text
Browser (React SPA)
  └─ Control Plane WebSocket/HTTP API
       └─ Node backend
            ├─ Runtime Layer (Pi SDK runtime/session)
            ├─ Session Domain Layer
            ├─ Agent Manager (multi-session orchestration)
            ├─ Provider Policy Manager (role-based model routing)
            ├─ Run Graph (orchestration state/lineage)
            ├─ Resource Catalog Layer
            ├─ Extension Bridge Layer
            └─ Persistence/Derived Metadata Layer
```

## 3. Runtime Foundation

### Primary engine
Pi SDK runtime/session primitives:

- `AgentSessionRuntime` — session lifecycle (new, switch, fork)
- `AgentSession` — prompt, stream, model control, events
- `subscribe()` — typed event streaming
- Pi resource loading/binding via SDK services

### Fallback engine
Raw RPC subprocess usage only when:

1. the required behavior cannot be implemented through the SDK yet
2. the fallback is isolated behind a backend service interface
3. the fallback is documented with an exit condition

See `RPC_FALLBACK_MATRIX.md` for the complete matrix.

## 4. Backend Domain Modules

### 4.1 Runtime Layer
**File target**: `server/src/runtime/`

Responsibilities:
- create and own the active `AgentSessionRuntime`
- bind/unbind the current `runtime.session`
- translate SDK events into control-plane events via RuntimeEventAdapter
- coordinate session replacement safely
- own runtime lifecycle diagnostics

Key invariants:
- a session object may be replaced at runtime
- all subscribers must survive replacement through rebinding
- extensions must be rebound after replacement

### 4.2 Session Domain Layer
**File target**: `server/src/sessions/`

Responsibilities:
- session list/hydration from Pi session files
- session metadata enrichment (model, thinking, queue, compaction state)
- fork/clone/lineage tracking
- cold-start restoration
- derived session summaries for the sidebar
- read-only historical reconstruction when not live

Session data sources:
1. **Live runtime state** when a session is active
2. **Pi session files** for persisted history
3. **Derived app metadata** for UI-specific control-plane data (sidecars)

Required session metadata beyond Pi basics:
- session id, file path, cwd/workspace
- active model, thinking level
- queue state, compaction state, retry state
- active personality/profile, applied packages/templates/skills
- orchestration summary (active runs)
- fork parent/lineage
- timestamps

### 4.3 Agent Manager
**File target**: `server/src/orchestration/agent-manager.ts`

Inspired by nanobot's SubagentManager. Manages multiple Pi sessions as named agents.

Responsibilities:
- create/track/terminate agent sessions by role
- maintain agent registry (id, role, session, model policy, status)
- isolated context per agent (each is its own Pi session)
- status tracking per agent (idle, active, waiting, completed, failed)
- announce results to the orchestration layer

Agent lifecycle:
```
create(role, task, options) -> agentId
  └─ creates a new Pi session via AgentSessionRuntime
  └─ applies model policy from ProviderPolicyManager
  └─ subscribes to session events
  └─ registers in agent registry

status(agentId) -> AgentStatus
  └─ { id, role, state, model, progress, result }

terminate(agentId)
  └─ aborts if streaming
  └─ disposes session
  └─ removes from registry
```

### 4.4 Provider Policy Manager
**File target**: `server/src/providers/provider-policy-manager.ts`

Inspired by nanobot's FallbackProvider + circuit breaker.

Responsibilities:
- map agent roles to model preferences (stored as data, not hardcoded)
- implement fallback chains per provider
- circuit breaker logic: trip after N consecutive failures, cooldown, half-open probe
- selective retry: never retry auth failures, only timeouts/rate-limits/5xx
- expose "why this model" reasoning for UI

Policy shape:
```typescript
interface ModelPolicy {
  role: string;                    // e.g. "planner", "worker", "scout"
  primary: ModelPreference;        // preferred model
  fallbacks: ModelPreference[];    // ordered fallback list
  thinkingLevel?: ThinkingLevel;
  reasoningProfile?: string;
}

interface ProviderHealth {
  providerId: string;
  consecutiveFailures: number;
  circuitState: "closed" | "open" | "half-open";
  lastFailure?: number;
  cooldownMs: number;
}
```

### 4.5 Run Graph
**File target**: `server/src/orchestration/run-graph.ts`

Tracks orchestration state as a DAG of runs.

Responsibilities:
- create/update/complete run records
- maintain parent/child/fan-out relationships
- track run status, timing, evidence, artifacts
- expose graph to UI for visualization

Run record:
```typescript
interface RunRecord {
  runId: string;                  // app-generated, stable
  parentRunId?: string;
  sessionId: string;              // Pi session backing this run
  agentId: string;                // from AgentManager
  role: string;
  objective: string;
  modelPolicy: string;            // policy ID from ProviderPolicyManager
  state: RunState;
  timestamps: { created, started?, ended? };
  result?: RunResult;
  evidence?: string[];            // artifact paths or summaries
  decisions?: PendingDecision[];
}

type RunState =
  | "queued" | "active" | "waiting_for_input"
  | "waiting_for_parent" | "completed" | "failed" | "cancelled";
```

### 4.6 Orchestration Executor
**File target**: `server/src/orchestration/orchestration-executor.ts`

Executes orchestration patterns using AgentManager + RunGraph.

Supported patterns (inspired by pi-subagents):
- **Single task**: create one agent, run to completion
- **Chain**: sequential handoff (scout -> planner -> worker -> reviewer)
- **Parallel**: concurrent agents with concurrency limit
- **Fan-out/fan-in**: parallel agents -> single aggregator
- **Background/async**: non-blocking chain execution

Context passing between chain steps via evidence handoff (equivalent to pi-subagents' `{previous}` pattern).

### 4.7 Resource Catalog Layer
**File target**: `server/src/catalog/`

Responsibilities:
- discover and normalize resources from Pi scopes
- expose resources to UI via typed DTOs
- apply resources to sessions/personalities
- separate implicit Pi discovery from explicit product-level management

Catalog domains: extensions, skills, prompt templates, packages, context files, personality profiles, context policies, agent profiles

### 4.8 Extension Bridge Layer
**File target**: `server/src/extensions/`

Responsibilities:
- bind runtime extensions
- surface extension UI requests to web clients
- provide browser-safe equivalents for: select, confirm, input, editor, notify, setStatus, setWidget, setTitle, set_editor_text
- clearly fail unsupported TUI-only behaviors

### 4.9 Persistence / Derived Metadata Layer
**File target**: `server/src/sessions/session-sidecar.ts` (exists)

Storage split:
- Pi JSONL session files remain Pi-owned
- App-specific metadata in sidecar files under `.pi/control-plane/`
- Derived indexes for fast listing/searching

Sidecar data per session:
- active personality/context policy/model workflow
- resource assignment summary
- orchestration summary/index
- UI-only cached fields
- last-synced timestamps

Reconciliation: if sidecar conflicts with Pi session reality, Pi wins and sidecar is repaired.

## 5. Frontend Architecture

React SPA with domain-sliced state.

### 5.1 State Slices

**Session/chat**: active session, message stream, queue state, session summaries
**Runtime**: connection status, runtime health, model/thinking, compaction/retry
**Orchestration**: agents, runs, run graph, run events, pending decisions
**Catalog**: skills, templates, packages, extensions, personalities, context policies
**Extension UI**: pending dialogs, notices, widget/status payloads
**Provider**: model inventory, active policies, provider health, fallback state

### 5.2 Frontend Screens / Panels

Minimum core surfaces:
- Chat/thread view
- Session browser
- Runtime inspector
- **Agent/orchestration panel** (run graph, agent status, model per agent)
- **Provider/model workflow panel** (policies, fallback chains, health)
- Resources panel (skills, templates, extensions, packages)
- Extension interaction surface
- Settings/diagnostics

## 6. Protocol Shape

The browser/backend WebSocket protocol is a **control-plane protocol**:

- initialization snapshots (session, runtime, orchestration, catalog state)
- session attach/switch/new/fork/clone
- prompt/steer/follow-up/abort
- model/provider workflow changes
- orchestration events (run_created, run_updated, run_completed, agent_status)
- catalog queries and apply actions
- extension UI requests/responses
- diagnostics/health snapshots

Preserve backward-compatible chat/session messages during migration. Add new control-plane event families incrementally.

## 7. Migration Compatibility

During migration:
- keep current chat UX working
- translate SDK events into current message structures initially
- gradually add new control-plane event families
- cut over UI domains incrementally

## 8. Design Constraints

- single-user first, localhost first
- maintain React SPA
- do not couple business logic to UI-extract components
- do not duplicate shared types across app/server
- do not let orchestration state hide inside chat messages
- do not treat skills/prompts/packages/personas as unstructured strings
- do not let legacy RPC docs drive new architecture decisions
- keep modules small and focused (nanobot principle: one file per domain)

## 9. Success Condition

This architecture succeeds when:
- stable streaming chat works
- session replacement does not break
- orchestrated runs are visible as first-class state with run graph
- each agent shows its model, role, and policy
- multi-provider routing with fallback is operational
- resource catalogs are browsable
- web-safe extension UI works
- the system can evolve without a full rewrite
