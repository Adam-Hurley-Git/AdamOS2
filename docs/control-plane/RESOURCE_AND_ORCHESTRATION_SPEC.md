# Resource and Orchestration Spec

**Updated**: 2026-06-15

## 1. Purpose

Pi provides real primitives for extensions, skills, templates, packages, settings, context files, and model registries. Our product adds a control-plane layer on top.

This document defines:
- resource types and their control-plane treatment
- orchestration model with concrete execution patterns
- multi-provider routing policies
- agent profiles and apply semantics

---

## 2. Canonical Resource Types

### 2.1 Extensions
**Pi-native**: TypeScript modules that register tools, commands, UI interactions, event handlers, providers.

**Control-plane treatment**:
- list installed/discovered extensions with source scope and path
- show enabled/disabled state
- show commands/tools/providers contributed by each extension
- show whether the extension exposes web-safe UI interactions

### 2.2 Skills
**Pi-native**: discovered from Pi skill locations/packages/settings, loaded on demand.

**Control-plane treatment**:
- searchable catalog with description, source scope, path
- preview/read full content
- attach to personality/profile bundles
- force-invoke affordance

### 2.3 Prompt Templates
**Pi-native**: file-based `/name` expansions with optional description and argument hints.

**Control-plane treatment**:
- searchable command/template catalog
- argument hint display
- attach to personalities or package bundles
- invoke from chat/control surfaces

### 2.4 Packages
**Pi-native**: installable bundles (npm/git/local) containing extensions, skills, prompts, themes.

**Control-plane treatment**:
- installed-package inventory with scope, source, version
- exposed resources listing
- enable/disable view
- personality dependency mapping

### 2.5 Context Files / Prompt Layers
**Pi-native**: AGENTS.md/CLAUDE.md, system prompt override/append, project/global loading.

**Control-plane treatment**:
- prompt-layer inspector showing effective context sources
- distinguish: global context, project context, session/personality overlays, temporary run-specific layers

### 2.6 Personalities
**Product abstraction** — a reusable bundle that compiles to Pi primitives.

Fields:
- id, name, description
- system prompt layers, appended guidance
- model default, thinking default
- active skill set or recommended skills
- prompt template shortcuts
- extension/package requirements
- context policy reference
- orchestration defaults (preferred chain pattern, default agent roles)

Example personalities: fast executor, careful reviewer, product planner, docs writer, orchestrator

**Rule**: a personality must always compile down to real Pi primitives. Never hidden magic.

### 2.7 Context Policies
**Product abstraction** — controls context composition.

Fields:
- id, name
- included/excluded context sources
- system prompt layer rules
- compaction preference, auto-compaction preference
- default package/template context attachments
- personality compatibility

**Compile-down rule**: only produces context-file inclusion/exclusion, system prompt override/append, Pi settings/compaction options, and product-side resource attachment defaults.

### 2.8 Agent Profiles
**Product abstraction** — defines a complete agent identity for orchestration.

Fields:
- id, name
- base role (scout, planner, worker, reviewer, orchestrator, researcher, validator)
- personality id
- model workflow policy id
- context policy id
- recommended skills
- extension/package dependencies
- optional custom prompt layer
- workspace scope rules (full access, read-only, worktree-isolated)

**Important distinction**:
- **role** = what job the run is doing
- **personality** = how it should behave
- **policy** = what models/context/resources it gets

Keep these three separate.

---

## 3. Orchestration Model

### 3.1 Core Principle
Orchestrated/delegated work must be represented as first-class state, not flattened into a chat stream.

### 3.2 Orchestration Primitives

#### Agent
A running Pi session with a role, managed by the AgentManager.

```typescript
interface AgentInstance {
  agentId: string;
  role: string;
  profileId?: string;         // AgentProfile reference
  sessionId: string;          // Pi session ID
  modelPolicy: string;        // active model policy
  state: "idle" | "active" | "waiting" | "completed" | "failed";
  createdAt: number;
  task?: string;
}
```

#### Run
A single execution unit within an orchestration.

```typescript
interface RunRecord {
  runId: string;              // app-generated, stable
  parentRunId?: string;
  sessionId: string;
  agentId: string;
  role: string;
  objective: string;
  modelPolicy: string;
  state: RunState;
  timestamps: { created: number; started?: number; ended?: number };
  result?: { summary: string; artifacts?: string[]; success: boolean };
  evidence?: string[];        // output from previous chain step
  decisions?: PendingDecision[];
}

type RunState =
  | "queued" | "active" | "waiting_for_input"
  | "waiting_for_parent" | "completed" | "failed" | "cancelled";
```

#### Run Graph
A DAG of runs showing parent/child/fan-out relationships.

#### Handoff
A typed transition between runs with evidence passing.

Examples: plan -> implement, implement -> review, review -> fix, scout -> planner

### 3.3 Execution Patterns

Inspired by pi-subagents. Our backend implements these directly using Pi SDK sessions.

#### Single Task
```
orchestrate({ agent: "worker", task: "refactor auth module" })
```
Creates one agent session, runs to completion, records result.

#### Chain
```
orchestrate({
  chain: [
    { agent: "scout", task: "map the auth flow and summarize key files" },
    { agent: "planner", task: "create implementation plan from {previous}" },
    { agent: "worker", task: "implement the plan from {previous}" },
    { agent: "reviewer", task: "review changes from {previous}" }
  ]
})
```
Sequential execution. Each step receives the previous step's output as evidence.

#### Parallel
```
orchestrate({
  parallel: [
    { agent: "scout", task: "audit auth module" },
    { agent: "scout", task: "audit API client" }
  ],
  concurrency: 2
})
```
Concurrent execution with concurrency limit.

#### Fan-out/Fan-in
```
orchestrate({
  chain: [
    { agent: "scout", task: "gather context" },
    { parallel: [
      { agent: "worker", task: "implement feature A from {previous}" },
      { agent: "worker", task: "implement feature B from {previous}" }
    ], concurrency: 2 },
    { agent: "reviewer", task: "review all changes from {previous}" }
  ]
})
```
Parallel workers feed into a single aggregator.

#### Background/Async
```
orchestrate({ chain: [...], async: true })
```
Non-blocking: the orchestration runs in the background while the primary session continues.

### 3.4 Context Passing (Evidence Handoff)
Between chain steps, the previous run's output is passed as evidence:
- Output text summary
- Artifact file paths
- Structured result data

This is our equivalent of pi-subagents' `{previous}` template variable. The backend manages the handoff; the UI shows the evidence chain in the run graph.

### 3.5 Workspace Scope
For parallel agents that write files, workspace isolation prevents conflicts:
- **Full access**: agent works in the project directory (default for single agents)
- **Read-only**: agent can read but not write (scouts, reviewers)
- **Worktree-isolated**: agent works in a git worktree branch (parallel workers)

### 3.6 Agent Roles

First-class roles for the UI:
- **primary agent** — the main session the operator interacts with
- **orchestrator** — coordinates other agents
- **scout** — read-only exploration and context gathering
- **planner** — creates implementation plans
- **worker** — implements code changes
- **reviewer** — reviews and validates changes
- **validator** — runs tests and checks
- **researcher** — deep investigation tasks

Each role maps to an agent profile with model preferences.

---

## 4. Multi-Provider Model Routing

### 4.1 Role-Based Defaults

| Role | Model Preference | Reasoning |
|---|---|---|
| orchestrator | strongest reasoning model | needs to plan and coordinate |
| planner | strong reasoning model | needs to analyze and design |
| scout | fast/cheap model | read-only exploration |
| worker | strong coding model | needs to write correct code |
| reviewer | strong reasoning model | needs to evaluate quality |
| validator | fast model | runs tests, checks output |
| researcher | strong reasoning model | deep analysis |

### 4.2 Fallback Chain (Circuit Breaker)

```
Primary provider attempt
  └─ success? done
  └─ retryable error (timeout, rate limit, 5xx)?
       └─ try fallback[0]
            └─ success? done
            └─ try fallback[1] ...
  └─ non-retryable error (auth, 4xx)? fail immediately

Circuit breaker per provider:
  - closed: normal operation
  - open: skip this provider (after N consecutive failures)
  - half-open: allow one probe request after cooldown
```

### 4.3 Policy Data Shape

```typescript
interface ModelWorkflowPolicy {
  id: string;
  name: string;
  roleDefaults: Record<string, ModelPreference>;
  fallbackChain: ModelPreference[];
  circuitBreaker: {
    failureThreshold: number;    // trips after N failures
    cooldownMs: number;          // time before half-open probe
  };
}

interface ModelPreference {
  providerId: string;
  modelId: string;
  thinkingLevel?: ThinkingLevel;
  reasoningProfile?: string;
}
```

---

## 5. Resource Catalog API

Backend exposes normalized DTOs in a shared schema layer:

- `ExtensionRecord`
- `SkillRecord`
- `PromptTemplateRecord`
- `PackageRecord`
- `PersonalityRecord`
- `ContextPolicyRecord`
- `AgentProfileRecord`
- `ModelWorkflowPolicyRecord`

**Shared DTO rule**: these live in `shared/control-plane-schema.ts`, not duplicated in app/server.

---

## 6. UI Surfaces

### 6.1 Resources Workspace
Tabs or panels for: Skills, Templates, Extensions, Packages, Personalities, Context Policies, Agent Profiles

### 6.2 Orchestration Workspace
- active runs with status
- run graph/tree visualization
- handoff summaries with evidence
- pending decisions
- run artifacts
- agent status and model per agent

### 6.3 Session Integration
Each session shows: active personality, context policy, model workflow, active/recent runs, extension interactions

### 6.4 Provider Workflow Panel
- model inventory across providers
- active policies and role mappings
- provider health (circuit breaker state)
- fallback chain visualization
- "why this model" explainability per run

---

## 7. Apply Semantics and Precedence

### Precedence (lowest to highest)
1. global Pi/user defaults
2. project defaults
3. package-provided defaults
4. personality defaults
5. context policy defaults
6. session-level explicit assignment
7. run-level temporary override

### Apply rules
- **skill**: changes recommended skill context for future prompts in scope
- **prompt template**: changes available shortcuts/templates
- **package**: changes discovered resource set and declared defaults
- **personality**: applies prompt/model/skill/context bundle
- **context policy**: applies context inclusion/compaction/system-prompt rules
- **model workflow policy**: changes provider/model/thinking/fallback for future runs
- **agent profile**: applies role + personality + model policy as a unit

---

## 8. Maintenance Rules

1. Do not hardcode personalities as frontend-only presets. Store as backend data.
2. Do not let package discovery remain opaque. Catalog and expose.
3. Do not conflate prompts, skills, extensions, and packages. Different semantics.
4. Do not bury orchestration policy in chat messages. Explicit run state.
5. Every abstraction maps back to Pi-native primitives.
6. Keep modules small and focused.

---

## 9. Success Condition

This layer succeeds when:
- agent maintenance is explicit and data-driven
- personalities/context/policies are understandable and reusable
- multi-provider routing is visible and controllable with fallback chains
- orchestration can be reasoned about from the UI without reading raw logs
- the system stays faithful to Pi's resource/runtime model
