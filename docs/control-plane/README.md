# Pi Control Plane Docs

**Updated**: 2026-06-15

This directory is the source of truth for the control plane build.

## Read Order

1. `../../CLAUDE.md` — project rules, architecture direction, build status
2. `../../NORTH_STAR.md` — product goal, design philosophy, acceptance criteria
3. `ARCHITECTURE_SPEC.md` — system design: all backend modules, frontend architecture, protocol
4. `RESOURCE_AND_ORCHESTRATION_SPEC.md` — orchestration patterns, resource types, agent profiles, multi-provider routing
5. `IMPLEMENTATION_PLAN.md` — 3-wave build plan with acceptance criteria per wave
6. `DOCS_GROUNDING.md` — Pi SDK evidence for every architectural decision
7. `RPC_FALLBACK_MATRIX.md` — when raw RPC is allowed vs SDK-first
8. `../../AUDIT.md` — gap analysis with priority assessment
9. `../../TASKS.md` — execution checklist (3-wave structure)

## Key Concepts

- **AgentManager**: manages multiple Pi sessions as named agents (nanobot SubagentManager pattern)
- **ProviderPolicyManager**: role-to-model routing with circuit breaker fallback (nanobot FallbackProvider pattern)
- **RunGraph**: parent/child orchestration DAG (OpenClaw run graph pattern)
- **Orchestration Executor**: chain/parallel/fan-out patterns (pi-subagents patterns)

## Legacy Docs

RPC-prototype-era docs archived to `../archive/2026-06-sdk-control-plane-shift/`. Historical only.
