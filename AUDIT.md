# Control Plane Audit

**Updated**: 2026-06-15
**Purpose**: describe the gap between the current prototype and the target Pi control plane.

## 1. Current State

The repository contains a working prototype with:

- React SPA frontend (20+ components in `app/src/ui-extract/`)
- Node server with WebSocket transport
- Session list/switch, prompt/streaming, model picker, steer/follow-up/abort
- SDK runtime manager (`server/src/runtime/sdk-runtime-manager.ts`)
- Runtime event adapter scaffolding
- Session sidecar with derived metadata
- Shared control-plane schema
- Frontend control-plane store foundation
- Backend regression tests for sidecar and session parsing

Historical prototype docs archived in `docs/archive/2026-06-sdk-control-plane-shift/`.

## 2. Reference Architecture Analysis

### Nanobot patterns extracted (2026-06-15)
- **SubagentManager**: isolated per-subagent context, lifecycle tracking, status dataclass, result announcement to MessageBus
- **FallbackProvider + circuit breaker**: sequential failover, trip after N failures, cooldown, half-open probe, selective retry
- **WebuiTurnCoordinator**: subscribes to RuntimeEventBus, publishes execution status/timing/model changes to WebSocket
- **AgentLoop state machine**: RESTORE → COMPACT → COMMAND → BUILD → RUN → SAVE → RESPOND → DONE
- Lightweight module design: one file per domain, ~3,500 total lines

### Pi-subagents patterns extracted (2026-06-15)
- Agent roles (scout, planner, worker, reviewer) as separate sessions
- Chain execution with `{previous}` context passing
- Parallel execution with concurrency control
- Fan-out/fan-in (parallel workers → single reviewer)
- Background/async chains
- Worktree isolation for parallel file-writing agents
- Output artifacts for structured handoff

### OpenClaw concepts adapted (2026-06-15)
- Run graph visibility (not hidden in transcripts)
- Agent profiles with role + personality + model policy
- Delegate tiers → role-based model routing

## 3. Gap Categories

### A. Orchestration Gap (CRITICAL — Wave 1 target)
**Current**: no multi-agent orchestration, no run graph, no agent management
**Target**: AgentManager (multi-session), RunGraph (parent/child DAG), orchestration executor (chain/parallel/fan-out)
**Reference**: nanobot SubagentManager, pi-subagents patterns

### B. Provider Routing Gap (CRITICAL — Wave 1 target)
**Current**: simple model picker, no role-based routing, no fallback chains
**Target**: ProviderPolicyManager with role → model mapping, fallback chains, circuit breaker
**Reference**: nanobot FallbackProvider

### C. Runtime Completion Gap (Wave 1 target)
**Current**: SDK runtime manager exists but session lifecycle not fully routed through runtime APIs; service composition incomplete
**Target**: all session lifecycle through runtime APIs; explicit service composition

### D. Event Model Gap (Wave 1-2 target)
**Current**: browser protocol relies on raw `agent_event` passthrough and transcript sync
**Target**: typed control-plane events for runtime, orchestration, provider, queue, tools, compaction, extension UI

### E. Frontend Architecture Gap (Wave 2 target)
**Current**: monolithic piStore, chat-centric layout, no orchestration/provider panels
**Target**: domain-sliced state, orchestration panel with run graph, provider panel with policies/health, runtime inspector

### F. Session Domain Gap (Wave 2 target)
**Current**: improved but still mixes live runtime concerns with file sync
**Target**: clean separation of live runtime state from historical read models; richer metadata

### G. Extension Bridge Gap (Wave 2 target)
**Current**: no browser-native extension UI bridge
**Target**: web-safe extension dialog/notification handling

### H. Resource Management Gap (Wave 3 target)
**Current**: no catalogs for skills/templates/extensions/packages
**Target**: searchable inspectable catalogs, personalities, context policies, agent profiles

### I. Maintainability Gap (ongoing)
**Current**: protocol/types/state still concentrated in prototype shape
**Target**: clear domain modules with shared contracts, lightweight nanobot-inspired architecture

## 4. Priority Assessment

**Wave 1 (Orchestration Foundation)** is the critical path because:
1. Orchestration and provider routing are the primary new capabilities the user needs
2. They require new backend modules that don't exist yet
3. They define the protocol events that frontend surfaces will consume
4. Everything else builds on top of them

**Wave 2 (UI Surfaces)** is high priority because:
1. The operator needs to see and control orchestration from the browser
2. Frontend state needs reorganization before it becomes unmanageable
3. Runtime inspector and provider panel add immediate value

**Wave 3 (Catalogs + Polish)** is important but less urgent because:
1. Resource catalogs add management capability but aren't blocking orchestration
2. Personalities and agent profiles make the system more usable but work without them
3. Tests and hardening ensure sustainability

## 5. Active Reference Docs

- `NORTH_STAR.md` — product goal and acceptance criteria
- `docs/control-plane/ARCHITECTURE_SPEC.md` — system design
- `docs/control-plane/RESOURCE_AND_ORCHESTRATION_SPEC.md` — orchestration and resource details
- `docs/control-plane/IMPLEMENTATION_PLAN.md` — 3-wave build plan
- `docs/control-plane/DOCS_GROUNDING.md` — Pi SDK evidence for decisions
- `docs/control-plane/RPC_FALLBACK_MATRIX.md` — when RPC is allowed
- `TASKS.md` — execution checklist
