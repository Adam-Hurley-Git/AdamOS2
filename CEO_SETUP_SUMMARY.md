# CEO Orchestrator Setup — Complete ✅

**Created**: 2026-06-14

## ⚠️ IMPORTANT: Configure Your Arlai Provider

The CEO Orchestrator is configured to use:
- **Codex** (openai-codex) for the orchestrator role
- **Arlai** for all worker roles (planner, scout, worker, reviewer, validator, researcher)

**You need to replace the placeholder Arlai provider/models with your actual values.**

See "Configuration" section below.

## What Was Built

### 1. CEO Orchestrator Agent Profile
**File**: `server/src/catalog/agent-profile-service.ts`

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

### 2. CEO Personality
**File**: `server/src/catalog/personality-service.ts`

- **ID**: `ceo`
- **Name**: CEO Orchestrator
- **Description**: Expert delegator that coordinates subagents for optimal results
- **System Prompt Layer**: `ceo_orchestrator`
- **Appended Guidance**: Complete delegation framework with:
  - Subagent role descriptions
  - Standard workflow patterns
  - Complex task handling
  - Quick task shortcuts
  - Communication style guidelines
  - Success criteria

### 3. CEO Context Policy
**File**: `server/src/catalog/context-policy-service.ts`

```typescript
{
  id: 'ceo_context',
  name: 'CEO Orchestrator Context',
  includedContextSources: ['workspace', 'recent_files', 'agent_instructions'],
  compactionPreference: 'auto',
  autoCompaction: true
}
```

### 4. CEO Model Workflow Policy
**File**: `server/src/providers/provider-policy-manager.ts`

**Primary Models**:
- **Orchestrator**: Codex gpt-5.5 (high thinking)
- **Planner**: Arlai arlai-3.5 (medium thinking)
- **Scout**: Arlai arlai-3.5-mini (fast)
- **Worker**: Arlai arlai-3.5
- **Reviewer**: Arlai arlai-3.5 (medium thinking)
- **Validator**: Arlai arlai-3.5-mini (fast)
- **Researcher**: Arlai arlai-3.5 (medium thinking)

**Fallback Chain**:
1. Codex gpt-5.4
2. Codex gpt-5.4-mini
3. Arlai arlai-3.5-mini

**Circuit Breaker**: 3 failures → 60s cooldown

### 5. Documentation
**File**: `docs/control-plane/CEO_ORCHESTRATOR.md`

Complete guide covering:
- Architecture overview
- Model routing table
- 4 delegation patterns (standard, complex, quick, research-first)
- Usage examples (UI, API, progress tracking)
- Configuration details
- Review loop explanation
- Customization guide
- Troubleshooting

## How to Use

### From the UI

1. **Start a new session** with CEO Orchestrator
2. **Describe your task** (e.g., "Add user authentication to the app")
3. **Watch the delegation** happen in the Orchestration Panel
4. **Review the results** in the Run Graph

### Standard Delegation Chain

```
scout → planner → worker → reviewer → (worker → reviewer)* → validator → done
```

The CEO Orchestrator automatically:
1. Assigns tasks to the right subagent
2. Passes evidence between steps
3. Handles review iterations
4. Validates final output

### API Usage

```typescript
import { wsAdapter } from '@/lib/wsAdapter';

// Launch a standard workflow
wsAdapter.launchOrchestration({
  root: {
    kind: 'chain',
    steps: [
      { kind: 'task', agent: 'scout', task: 'Map the codebase structure' },
      { kind: 'task', agent: 'planner', task: 'Create implementation plan from {previous}' },
      { kind: 'task', agent: 'worker', task: 'Implement from {previous}' },
      { kind: 'task', agent: 'reviewer', task: 'Review from {previous}' }
    ]
  },
  cwd: process.cwd()
});
```

## Files Modified

| File | Change |
|------|--------|
| `shared/control-plane-schema.ts` | Added `AgentRole` type |
| `server/src/catalog/agent-profile-service.ts` | Added CEO orchestrator profile |
| `server/src/catalog/personality-service.ts` | Added CEO personality with delegation guidance |
| `server/src/catalog/context-policy-service.ts` | Added CEO context policy |
| `server/src/providers/provider-policy-manager.ts` | Added CEO policy with Codex/Arlai routing |

## Configuration

### Step 1: Find Your Arlai Provider and Model Names

1. **Check your Pi settings** or **model configuration** to find the actual Arlai provider name
2. **List available models** to find the correct Arlai model IDs

Example:
```typescript
// If your Arlai provider is 'arlai' and models are:
// - arlai-default
// - arlai-fast
// - arlai-reasoning

// Then update server/src/providers/provider-policy-manager.ts:
roleDefaults: {
  orchestrator: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'high' },
  planner: { providerId: 'arlai', modelId: 'arlai-reasoning', thinkingLevel: 'medium' },
  scout: { providerId: 'arlai', modelId: 'arlai-fast' },
  worker: { providerId: 'arlai', modelId: 'arlai-default' },
  reviewer: { providerId: 'arlai', modelId: 'arlai-reasoning', thinkingLevel: 'medium' },
  validator: { providerId: 'arlai', modelId: 'arlai-fast' },
  researcher: { providerId: 'arlai', modelId: 'arlai-reasoning', thinkingLevel: 'medium' },
  primary: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'high' },
},
```

### Step 2: Verify the CEO Agent is Registered

The CEO agent should appear in the Agents page under "Your Custom Agents". If it doesn't:

1. **Check the server logs** for any errors
2. **Verify the catalog is loading** by checking the browser console
3. **Make sure the server is running** and the catalog endpoint is accessible

### Step 3: Test the CEO Orchestrator

1. Start a new session with the CEO Orchestrator
2. Describe a task (e.g., "Add user authentication")
3. Watch the delegation happen in the Orchestration Panel
4. Verify the CEO is using Codex for orchestration and Arlai for workers

### Immediate
1. ✅ CEO Orchestrator is configured and ready
2. ✅ Model routing is set up (Codex for orchestrator, Arlai for workers)
3. ✅ Review loop is defined in the personality
4. ⏳ **Configure your Arlai provider/models** (see Configuration section above)
5. ⏳ Test the CEO in a real session

### Optional Enhancements
1. **Add custom subagents** (security reviewer, performance optimizer, etc.)
2. **Create specialized policies** (fast mode, careful mode, production mode)
3. **Build UI templates** for common delegation patterns
4. **Add metrics** to track delegation success rates

## Verification

✅ TypeScript compilation: **PASSED**
- Server: `npx tsc -p server/tsconfig.json --noEmit`
- App: `npx tsc --noEmit`

✅ Configuration: **COMPLETE**
- Agent profile registered
- Personality registered
- Context policy registered
- Model policy registered

## Quick Reference

**CEO Agent ID**: `ceo_orchestrator`
**Personality ID**: `ceo`
**Policy ID**: `ceo_policy`
**Context ID**: `ceo_context`

**Orchestrator Model**: Codex gpt-5.5 (high thinking)
**Worker Models**: Arlai arlai-3.5

**Fallback**: Codex gpt-5.4 → gpt-5.4-mini → Arlai arlai-3.5-mini
