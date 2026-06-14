# CEO Orchestrator — Your Personal AI Chief of Staff

**Updated**: 2026-06-15

## Overview

The **CEO Orchestrator** is your main point of contact — an expert delegator that coordinates specialized subagents to complete tasks. It rarely does work itself; instead, it's an expert at assigning the right task to the right subagent.

## Architecture

```
You (User)
  ↓
CEO Orchestrator (Codex gpt-5.5, high thinking)
  ↓
┌─────────────────────────────────────────────────┐
│  Subagent Delegation Chain                      │
│                                                 │
│  scout (Arlai) → planner (Arlai) → worker (Arlai) │
│       ↓              ↓              ↓           │
│  reviewer (Arlai) → validator (Arlai)           │
└─────────────────────────────────────────────────┘
```

## Model Routing

| Role | Model | Provider | Thinking Level | Purpose |
|------|-------|----------|----------------|---------|
| **orchestrator** | gpt-5.5 | OpenAI Codex | high | Your CEO agent — strategic coordination |
| **planner** | arlai-3.5 | Arlai | medium | Creates detailed implementation plans |
| **scout** | arlai-3.5-mini | Arlai | off | Fast codebase exploration |
| **worker** | arlai-3.5 | Arlai | off | Implements code changes |
| **reviewer** | arlai-3.5 | Arlai | medium | Reviews quality and best practices |
| **validator** | arlai-3.5-mini | Arlai | off | Runs tests and validates results |
| **researcher** | arlai-3.5 | Arlai | medium | Deep investigation and analysis |

**Fallback Chain**: If Arlai fails, falls back to:
1. OpenAI Codex gpt-5.4
2. OpenAI Codex gpt-5.4-mini
3. Arlai arlai-3.5-mini

## Standard Delegation Patterns

### Pattern 1: Standard Workflow (Most Tasks)

```typescript
orchestrate({
  chain: [
    { agent: 'scout', task: 'Gather context about the task' },
    { agent: 'planner', task: 'Create detailed implementation plan from {previous}' },
    { agent: 'worker', task: 'Execute the plan from {previous}' },
    { agent: 'reviewer', task: 'Review quality and suggest improvements from {previous}' },
    { agent: 'worker', task: 'Apply improvements from {previous}' }
  ]
})
```

**Use case**: Feature implementation, refactoring, bug fixes

---

### Pattern 2: Complex Tasks (Multiple Features)

```typescript
orchestrate({
  chain: [
    { agent: 'scout', task: 'Map the entire scope' },
    { agent: 'planner', task: 'Create master plan with subtasks from {previous}' },
    {
      parallel: [
        { agent: 'worker', task: 'Implement subtask A from {previous}' },
        { agent: 'worker', task: 'Implement subtask B from {previous}' },
        { agent: 'worker', task: 'Implement subtask C from {previous}' }
      ],
      concurrency: 3
    },
    { agent: 'reviewer', task: 'Review all changes from {previous}' },
    { agent: 'validator', task: 'Run full test suite from {previous}' }
  ]
})
```

**Use case**: Large features, system redesigns, multi-file changes

---

### Pattern 3: Quick Tasks (Simple Changes)

```typescript
orchestrate({
  chain: [
    { agent: 'worker', task: 'Make the requested change' },
    { agent: 'reviewer', task: 'Quick quality check from {previous}' }
  ]
})
```

**Use case**: Typos, simple config changes, documentation updates

---

### Pattern 4: Research-First Tasks

```typescript
orchestrate({
  chain: [
    { agent: 'researcher', task: 'Investigate the problem domain' },
    { agent: 'planner', task: 'Create plan from {previous}' },
    { agent: 'worker', task: 'Implement from {previous}' },
    { agent: 'reviewer', task: 'Review from {previous}' }
  ]
})
```

**Use case**: New technology integration, architectural decisions, complex problems

---

## How to Use

### 1. Start a CEO Orchestrator Session

From the Control Plane UI:

1. Click **"New Session"**
2. Select **"CEO Orchestrator"** from the agent dropdown
3. Describe your task

### 2. Orchestrate via API

```typescript
// From your application code
import { wsAdapter } from '@/lib/wsAdapter';

const orchestrationRequest = {
  root: {
    kind: 'chain',
    steps: [
      { kind: 'task', agent: 'scout', task: 'Map the authentication flow' },
      { kind: 'task', agent: 'planner', task: 'Create implementation plan from {previous}' },
      { kind: 'task', agent: 'worker', task: 'Implement the plan from {previous}' },
      { kind: 'task', agent: 'reviewer', task: 'Review changes from {previous}' }
    ]
  },
  cwd: process.cwd()
};

wsAdapter.launchOrchestration(orchestrationRequest);
```

### 3. View Progress

The Control Plane UI shows:
- **Run Graph**: Visual DAG of all runs and their relationships
- **Agent Cards**: Status of each active agent (role, model, state)
- **Evidence Chain**: Output passed between chain steps
- **Provider Health**: Circuit breaker state for each provider

## Configuration

### Agent Profile

```typescript
{
  id: 'ceo_orchestrator',
  name: 'CEO Orchestrator',
  role: 'orchestrator',
  personalityId: 'ceo',
  modelWorkflowPolicyId: 'ceo_policy',
  contextPolicyId: 'ceo_context',
  workspaceScope: 'full'
}
```

### Personality

The CEO personality includes:
- **System Prompt Layer**: `ceo_orchestrator`
- **Appended Guidance**: Delegation patterns, subagent descriptions, communication style

### Context Policy

```typescript
{
  id: 'ceo_context',
  name: 'CEO Orchestrator Context',
  includedContextSources: ['workspace', 'recent_files', 'agent_instructions'],
  compactionPreference: 'auto',
  autoCompaction: true
}
```

## Review Loop

The CEO Orchestrator implements a **powerful review loop**:

```
worker → reviewer → (feedback) → worker → reviewer → validator → done
         ↑                                          ↓
         └─────────── iterative improvement ───────┘
```

**How it works**:
1. Worker implements a task
2. Reviewer provides feedback and suggestions
3. If improvements needed, worker applies them
4. Repeat until reviewer approves
5. Validator runs final checks
6. Task complete

## Customization

### Change the Orchestrator Model

Edit `server/src/providers/provider-policy-manager.ts`:

```typescript
const CEO_POLICY: ModelWorkflowPolicy = {
  // ...
  roleDefaults: {
    orchestrator: { providerId: 'openai-codex', modelId: 'gpt-5.1-codex', thinkingLevel: 'xhigh' },
    // ...
  },
  // ...
};
```

### Add Custom Subagents

Register new agent profiles in `server/src/catalog/agent-profile-service.ts`:

```typescript
this.register({
  id: 'security_reviewer',
  name: 'Security Reviewer',
  role: 'reviewer',
  personalityId: 'security_expert',
  modelWorkflowPolicyId: 'ceo_policy',
  contextPolicyId: 'ceo_context',
  workspaceScope: 'read_only',
});
```

### Modify Delegation Patterns

Edit the appended guidance in `server/src/catalog/personality-service.ts` to add new patterns or modify existing ones.

## Success Metrics

A good CEO Orchestrator session:
- ✅ Minimal direct work (CEO delegates 90%+ of tasks)
- ✅ Clear task assignments to subagents
- ✅ Quality-reviewed outputs (reviewer approves before completion)
- ✅ User understands the delegation process
- ✅ Results are production-ready

## Troubleshooting

### CEO doing too much work
- Check that the personality system prompt is loaded
- Verify the model has enough context about subagents
- Use explicit delegation patterns in prompts

### Subagents failing
- Check provider health in the Control Plane UI
- Verify fallback chain is configured
- Review circuit breaker state

### Slow execution
- Use `parallel` for independent tasks
- Reduce thinking level for simple tasks
- Use `arlai-3.5-mini` for fast operations

## Files

- **Agent Profile**: `server/src/catalog/agent-profile-service.ts`
- **Personality**: `server/src/catalog/personality-service.ts`
- **Context Policy**: `server/src/catalog/context-policy-service.ts`
- **Model Policy**: `server/src/providers/provider-policy-manager.ts`
- **Orchestration Executor**: `server/src/orchestration/orchestration-executor.ts`
