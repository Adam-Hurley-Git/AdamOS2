# Pi Control Plane — North Star

**Updated**: 2026-06-15
**Purpose**: define the product target we are building toward.

---

## 1. The Goal

Build a **personal, localhost-first, lightweight control plane for Pi agents**.

This web app must become the primary interface for working with Pi across:

- chat and streaming
- sessions and branching
- agent lifecycle management and orchestration
- multi-provider model routing and control
- skills, prompt templates, extensions, and packages
- personalities and context policies
- runtime health, diagnostics, and extension interactions

This is not a chat client. It is an **operator console** for Pi agents.

---

## 2. Design Philosophy

### Lightweight and maintainable
Inspired by nanobot's approach: keep the codebase small, domain modules focused, and abstractions shallow. Every module should be readable in one sitting. Prefer one file per domain over deep class hierarchies.

### Pi-native substrate
Pi SDK sessions are the runtime engine. We do not replace Pi's model/tool/session core. We build product-layer orchestration, routing, and visibility on top of it.

### Full agent control from UI
The operator must be able to:
- see what models each agent/run is using and why
- change model assignments per agent role
- launch, monitor, and terminate orchestrated workflows
- inspect run graphs showing parent/child delegation

### Multi-provider orchestration
An orchestrator agent can use one provider (e.g., a strong reasoning model for planning), while worker agents use another (e.g., a coding-optimized model for implementation, a fast model for scouts). This is role-based model routing, not just a model picker.

---

## 3. Product Boundaries

### In scope
- single-user, desktop-first browser UI
- localhost-first deployment
- Pi SDK runtime as the substrate
- agent orchestration with role-based model routing
- run graph visibility (parent/child/fan-out)
- resource catalogs and management
- chain/parallel/fan-out orchestration patterns (inspired by pi-subagents)
- circuit-breaker provider fallback (inspired by nanobot)

### Out of scope for now
- multi-user collaboration
- hosted SaaS deployment
- enterprise auth/RBAC
- replacing Pi's core runtime behavior
- visual drag-and-drop orchestration editor

---

## 4. Core Product Principles

1. **Pi remains the runtime substrate.** We build on Pi SDK sessions, not around them.
2. **The web app is the operator console.** Runtime state must be inspectable and controllable.
3. **Resources are explicit.** Skills, templates, extensions, packages, personalities, and context policies are visible and manageable.
4. **Delegated work is visible.** Orchestrated runs have their own state; they do not disappear into transcripts.
5. **Model routing is intentional.** Provider/model workflows are role-based and explainable, with fallback chains and circuit breakers.
6. **Migration preserves usability.** Existing session/chat flows cannot regress while the architecture evolves.
7. **Lightweight always.** Prefer small focused modules over framework-heavy abstractions.

---

## 5. What Success Looks Like

A successful build lets the operator:

- open the app and see all sessions quickly
- send prompts and watch live text/thinking/tool execution streaming
- steer, follow up, abort, compact, fork, and clone from the UI
- inspect current runtime state and session metadata
- launch orchestrated workflows (scout -> planner -> worker -> reviewer chains)
- see the run graph: what agents are active, blocked, completed, or waiting
- control which model each agent role uses and see why a fallback was applied
- manage skills/templates/packages/extensions/personality/context layers per session
- complete supported extension interactions in the browser

---

## 6. Required Capability Areas

### A. Session + Chat
- session browsing, switching, creation
- fork/clone flows
- live streaming (text, thinking, tools)
- steer/follow-up/abort
- reconnect stability

### B. Runtime Control
- active model and thinking state
- queue state, compaction state, retry state
- runtime diagnostics/health

### C. Agent Orchestration
- **AgentManager**: manage multiple Pi sessions as named agents with roles
- **RunGraph**: parent/child run lineage, fan-out/fan-in visualization
- chain execution (scout -> planner -> worker -> reviewer)
- parallel execution with concurrency control
- run status tracking (queued, active, waiting_for_input, completed, failed)
- evidence/artifact handoff between runs
- background/async orchestration

### D. Multi-Provider Model Routing
- **ProviderPolicyManager**: role-to-model routing policies
- fallback chains with circuit breaker (trip after N failures, cooldown, probe)
- per-agent-role model defaults (planner -> reasoning model, scout -> fast model)
- session-level and run-level override visibility
- reasoning profiles

### E. Resource Management
- skills, prompt templates, extensions, packages catalogs
- personalities (bundles of prompt + model + skills + context)
- context policies
- agent profiles (role + personality + model policy)

### F. Extension UI
- browser-safe dialog handling (select, confirm, input, editor)
- notification/status/widget handling
- explicit unsupported/degraded TUI-only cases

---

## 7. Acceptance Criteria

### Must pass during migration
- current session list/switch works
- current prompt/streaming works
- steer/follow-up/abort still work
- reconnect still works

### Must pass for the control plane
- runtime state is inspectable outside the transcript
- orchestrated runs are visible as first-class state with run graph
- each agent/run shows its model, role, and policy
- resource catalogs are browsable and understandable
- active personality/context/model workflow is visible per session
- supported extension interactions work in browser
- contributors can follow one authoritative doc set

---

## 8. Reference Architectures

### Nanobot patterns adopted
- **SubagentManager** -> our AgentManager (lifecycle, isolated context, status tracking)
- **FallbackProvider + circuit breaker** -> our ProviderPolicyManager (sequential failover, trip/cooldown/probe)
- **WebuiTurnCoordinator** -> our RuntimeEventAdapter (SDK events -> WebSocket)
- Lightweight module design (one file per domain)

### Pi-subagents patterns adopted
- **Chain execution** (scout -> planner -> worker -> reviewer)
- **Parallel execution** with concurrency control
- **Fan-out/fan-in** (parallel work -> single reviewer)
- **Agent roles** (scout, planner, worker, reviewer)
- **Context passing** via evidence handoff (`{previous}` pattern)
- **Worktree isolation** for parallel file-writing agents
- **Background/async** chains

### OpenClaw concepts adapted
- **Run graph visibility** (not hidden in transcripts)
- **Agent profiles** with role + personality + model policy
- **Delegate tiers** -> our role-based model routing

---

## 9. Source of Truth

Architecture and implementation guidance:

- `docs/control-plane/ARCHITECTURE_SPEC.md`
- `docs/control-plane/RESOURCE_AND_ORCHESTRATION_SPEC.md`
- `docs/control-plane/IMPLEMENTATION_PLAN.md`
- `docs/control-plane/DOCS_GROUNDING.md`
- `docs/control-plane/RPC_FALLBACK_MATRIX.md`

Legacy prototype docs are historical references only in `docs/archive/`.
