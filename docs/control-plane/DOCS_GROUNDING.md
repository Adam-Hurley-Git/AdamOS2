# Docs Grounding

**Updated**: 2026-06-15

This document grounds every architectural decision in real Pi primitives and reference projects. Nothing in the control plane design should be invented without a basis here.

---

## 1. Core Runtime — Pi SDK

### What Pi provides
Pi's SDK exposes these TypeScript primitives for custom UI/web/desktop apps:

- `createAgentSessionRuntime()` — creates the runtime that manages session lifecycle
- `AgentSessionRuntime` — owns session replacement: `newSession`, `switchSession`, `fork`
- `AgentSession` — the active session handle with full agent control:
  - `prompt()`, `steer()`, `followUp()`, `abort()`
  - `subscribe()` for real-time event streaming
  - `setModel()`, `setThinkingLevel()`, `cycleModel()`
  - `compact()`, `abortCompaction()`
  - `newSession()`, `switchSession()`, `fork()`, `navigateTree()`
  - `dispose()`
  - State access: `model`, `thinkingLevel`, `messages`, `isStreaming`, `sessionId`, `sessionFile`

### What Pi docs say
- The SDK is for custom UI/web/desktop/mobile apps (`README.md`, `docs/sdk.md`)
- For advanced multi-session runtime replacement, use `AgentSessionRuntime` (`docs/sdk.md`)
- The runtime API is the same layer used by Pi's built-in modes (`docs/sdk.md`)
- For Node/TypeScript apps, prefer direct SDK over spawning subprocesses (`docs/rpc.md`)

### Our rule
The control plane is **SDK-first**. RPC subprocess fallback only when a verified SDK gap exists.

---

## 2. Event Model — Pi SDK

### What Pi provides
`AgentSession.subscribe()` delivers typed events:

| Event | Data |
|---|---|
| `agent_start` | — |
| `agent_end` | `messages: AgentMessage[]` |
| `turn_start` | — |
| `turn_end` | `message`, `toolResults` |
| `message_start` | `message` |
| `message_update` | `message`, `assistantMessageEvent` (text_delta, thinking_delta) |
| `message_end` | `message` |
| `tool_execution_start` | `toolCallId`, `toolName`, `args` |
| `tool_execution_update` | `toolCallId`, `toolName`, `args`, `partialResult` |
| `tool_execution_end` | `toolCallId`, `toolName`, `result`, `isError` |
| `auto_compaction_start` | — |
| `auto_compaction_end` | — |
| `auto_retry_start` | — |
| `auto_retry_end` | — |

### Our rule
The frontend must model message streaming, tool lifecycle, queue state, compaction, retry, and extension UI as **first-class runtime state**, not as ad-hoc chat transcript additions.

---

## 3. Session Lifecycle — Pi SDK

### What Pi provides
- `AgentSession` owns prompting, streaming, model/thinking, compaction, queueing, events
- `AgentSessionRuntime` owns session replacement flows
- After replacement, `runtime.session` changes and subscriptions must be rebound
- `prompt()` can queue during streaming with `streamingBehavior: "steer" | "followUp"`
- Extension commands execute immediately during streaming

### Our rule
Every backend service must handle: runtime session replacement, subscriber rebinding, extension rebinding, and frontend reattachment without losing control-plane state.

---

## 4. Orchestration — Pi Subagents Extension

### What Pi provides natively
Pi does **not** ship a built-in subagent orchestration abstraction in the core SDK. Each `AgentSession` is a single agent.

### What the pi-subagents extension provides
The `pi-subagents` extension (community/ecosystem) demonstrates orchestration patterns built on Pi sessions:

**Agent roles**: scout, planner, worker, reviewer — each a separate Pi session
**Execution patterns**:
- Single agent task: `{ agent: "worker", task: "refactor auth" }`
- Chain: `{ chain: [scout, planner, worker, reviewer] }` — sequential handoff
- Parallel: `{ tasks: [agent1, agent2] }` — concurrent execution
- Fan-out/fan-in: parallel workers -> single reviewer
- Background/async: `{ chain: [...], async: true }`
- Worktree isolation: `{ tasks: [...], worktree: true }` for parallel file writes

**Context passing**: `{previous}` template variable passes output from one chain step to the next
**Output artifacts**: `output: "path/to/file.md"` for structured handoff
**Concurrency control**: `concurrency: N`, `failFast: true`

### Our rule
Our orchestration layer is a **product-layer capability** that uses these patterns:
- Each agent in a workflow is a Pi SDK session
- Our AgentManager creates/tracks/terminates these sessions
- Our RunGraph tracks the parent/child/fan-out relationships
- We build the chain/parallel/fan-out execution logic in our backend
- We do NOT depend on the pi-subagents extension itself; we implement equivalent patterns directly using Pi SDK sessions

---

## 5. Multi-Provider Model Routing — Pi SDK + Product Layer

### What Pi provides
- `ModelRegistry` — available models across providers
- `AgentSession.setModel()` — per-session model control
- `AgentSession.setThinkingLevel()` — per-session thinking control
- `cycleModel()` — model rotation
- Custom models/providers via config and extensions

### What Pi does NOT provide
- Role-based model routing (planner -> model X, worker -> model Y)
- Fallback chains with circuit breaker logic
- Policy engine for why a model was chosen

### Nanobot pattern we adopt
Nanobot's **FallbackProvider** with circuit breaker:
- Primary provider attempt
- Sequential fallback on retryable errors (timeouts, rate limits, 5xx)
- Circuit breaker: trip after N consecutive failures, cooldown period, half-open probe
- Selective retry: never retry auth failures

### Our rule
We build a **ProviderPolicyManager** as a product-layer abstraction:
- Maps agent roles to model preferences
- Implements fallback chains with circuit breaker per provider
- Stores policies as data (not hardcoded)
- Exposes "why this model" reasoning to the UI

---

## 6. Resources — Pi SDK

### What Pi provides natively
- **Extensions**: TypeScript modules with tools/commands/UI/providers (`docs/extensions.md`)
- **Skills**: discovered from Pi skill locations, loaded on demand (`docs/skills.md`)
- **Prompt templates**: file-based `/name` expansions with arguments (`docs/prompt-templates.md`)
- **Packages**: installable bundles of extensions/skills/prompts/themes (`docs/packages.md`)
- **Context files**: AGENTS.md/CLAUDE.md, system prompt override/append (`docs/sdk.md`)
- **Resource discovery**: user scope (`~/.pi/agent/`), project scope (`.pi/`), package manifests

### What Pi does NOT provide
- A "personality manager" or "context policy manager" product abstraction
- Agent profile management (role + personality + model policy)

### Our rule
Our product defines **personalities**, **context policies**, and **agent profiles** as bundles that compile down into real Pi primitives (system prompts, templates, skills, model settings, context files). They must never become hidden magic.

---

## 7. Extension UI — Pi SDK

### What Pi provides
- Extensions use `ctx.ui.*` methods (`docs/extensions.md`)
- RPC mode exposes an extension UI sub-protocol (`docs/rpc.md`)
- Some UI methods are dialog/fire-and-forget; TUI-specific features are degraded in RPC mode

### Browser-safe subset
Our web UI must support:
- `select`, `confirm`, `input`, `editor`
- `notify`, `setStatus`, `setWidget`, `setTitle`, `set_editor_text`

Unsupported TUI-only behaviors must be surfaced explicitly, never silently ignored.

---

## 8. Maintenance — Pi SDK

### What Pi provides
- `DefaultResourceLoader` for normal discovery (`docs/sdk.md`)
- Custom `ResourceLoader` for deterministic control (`examples/sdk/12-full-control.ts`)
- Packages for shareable bundles (`docs/packages.md`)

### Our rule
- Prefer deterministic backend-side resource discovery
- Keep shared contracts typed (shared schema layer)
- Build clear boundaries between runtime, orchestration, catalog, and UI layers
- Keep modules small and focused (nanobot principle)

---

## 9. Summary — What We Build vs What Pi Provides

| Capability | Pi Provides | We Build |
|---|---|---|
| Session lifecycle | `AgentSession`, `AgentSessionRuntime` | Session domain layer, sidecar metadata |
| Event streaming | `subscribe()`, typed events | RuntimeEventAdapter, control-plane WebSocket protocol |
| Model control | `setModel()`, `ModelRegistry` | ProviderPolicyManager, role-based routing, fallback chains |
| Orchestration | Individual sessions (no multi-agent) | AgentManager, RunGraph, chain/parallel/fan-out execution |
| Resources | Extensions, skills, templates, packages | Catalog layer, personalities, context policies, agent profiles |
| Extension UI | `ctx.ui.*`, RPC sub-protocol | Browser-safe extension bridge |
| Persistence | JSONL session files | Sidecar metadata, derived indexes |
