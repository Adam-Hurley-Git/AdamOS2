# Pi Control Plane — Active Project Instructions

**Updated**: 2026-06-15

## Active Goal
Build a **single-user, localhost-first, lightweight control plane for Pi agents**.

The product is an **operator console** for Pi agents — not just a chat client:

- sessions and chat with live streaming
- agent lifecycle management and multi-agent orchestration
- multi-provider model routing with fallback chains
- run graph visibility (parent/child/fan-out)
- skills, prompt templates, packages, and extensions
- personalities and context policies
- runtime diagnostics and extension UI interactions

## Source of Truth Docs

Read these when planning or implementing:

1. `NORTH_STAR.md` — product goal, design philosophy, acceptance criteria
2. `docs/control-plane/README.md` — doc read order
3. `docs/control-plane/ARCHITECTURE_SPEC.md` — system design with all backend modules
4. `docs/control-plane/RESOURCE_AND_ORCHESTRATION_SPEC.md` — orchestration patterns, resources, agent profiles
5. `docs/control-plane/IMPLEMENTATION_PLAN.md` — 3-wave build plan
6. `docs/control-plane/DOCS_GROUNDING.md` — Pi SDK evidence for every decision
7. `docs/control-plane/RPC_FALLBACK_MATRIX.md` — when RPC is allowed
8. `AUDIT.md` — gap analysis with priority assessment
9. `TASKS.md` — execution checklist (3-wave structure)

Do not use `docs/archive/` as the active architecture source.

## Architecture Direction

### Primary backend foundation
Pi SDK runtime/session primitives:
- `AgentSessionRuntime` — session lifecycle
- `AgentSession` — prompt, stream, model control, events
- `subscribe()` — typed event streaming

### Core new modules (Wave 1)
- **AgentManager** — manages multiple Pi sessions as named agents with roles
- **ProviderPolicyManager** — role-to-model routing with fallback chains and circuit breaker
- **RunGraph** — parent/child run lineage, orchestration state DAG
- **Orchestration Executor** — chain/parallel/fan-out execution patterns

### Reference architectures
- **Nanobot**: SubagentManager, FallbackProvider + circuit breaker, WebuiTurnCoordinator, lightweight modules
- **Pi-subagents**: chain/parallel/fan-out patterns, agent roles, evidence handoff, worktree isolation
- **OpenClaw**: run graph visibility, agent profiles, delegate tiers

### RPC stance
Raw `pi --mode rpc` is **fallback-only**: allowed for capability gaps and explicit isolation, not the primary target. See `RPC_FALLBACK_MATRIX.md`.

### Frontend stance
React SPA evolving from chat shell into multi-domain control plane with domain-sliced state.

## Project Rules

- Do not deepen old RPC-first architecture when the behavior belongs in SDK-runtime layer.
- Do not treat sessions, orchestration, resources, providers, or personalities as frontend-only concepts.
- Do not hide orchestration state inside chat transcripts. Use RunGraph.
- Do not conflate extensions, skills, prompt templates, packages, and personalities.
- Keep product abstractions grounded in real Pi primitives (see DOCS_GROUNDING.md).
- Prefer shared typed contracts between server and app (`shared/control-plane-schema.ts`).
- Preserve current user-critical flows during migration: session list/switch, prompt, streaming, abort, steer, follow-up, reconnect.
- Keep modules small and focused: one file per domain, readable in one sitting.

## Current Build Status

### Done
- Shared control-plane schema, SDK runtime manager, runtime event adapter
- Session sidecar with derived metadata, fork lineage
- Live session runtime summaries for model/thinking/queue/compaction/retry plus richer sidebar metadata
- Wave 1 orchestration foundation: AgentManager, ProviderPolicyManager, RunGraph, orchestration executor
- Frontend control-plane state slices and right-panel control-plane surfaces
- Resource catalog service and catalog browser UI for skills, prompts, extensions, packages, and context files
- Extension bridge with browser-hosted dialogs, notifications, status/widgets, and degraded TUI handling
- Backend tests for orchestration, provider policy, sidecar/session parsing
- Docs rewrite (2026-06-15)

### Next: Wave 2 completion + Wave 3 foundation
- Finish remaining runtime/session enrichment and SDK-runtime hardening
- Complete provider editor/model inventory
- Build resource catalogs, personalities, context policies, and agent profiles

See `TASKS.md` for the full checklist.

## Backend Target Modules
- Runtime layer (`server/src/runtime/`)
- Session domain (`server/src/sessions/`)
- Agent Manager (`server/src/orchestration/agent-manager.ts`)
- Provider Policy Manager (`server/src/providers/provider-policy-manager.ts`)
- Run Graph (`server/src/orchestration/run-graph.ts`)
- Orchestration Executor (`server/src/orchestration/orchestration-executor.ts`)
- Resource Catalog (`server/src/catalog/`)
- Extension Bridge (`server/src/extensions/`)

## Frontend Target Surfaces
- Sessions/chat (existing, evolving)
- Runtime inspector
- Orchestration panel (run graph, agent cards)
- Provider/model workflow panel
- Resources/catalogs
- Extension UI
- Settings/diagnostics

## Legacy Reference Docs

Archived in `docs/archive/2026-06-sdk-control-plane-shift/` — historical only.
