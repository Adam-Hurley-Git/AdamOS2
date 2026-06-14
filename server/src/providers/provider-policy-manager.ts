import { EventEmitter } from 'node:events';
import type {
  CircuitState,
  ModelAttempt,
  ModelPreference,
  ModelResolution,
  ModelWorkflowPolicy,
  ProviderHealth,
  ProviderPolicyManagerEvents,
  RetryClass,
} from './types.js';

const DEFAULT_POLICY_ID = 'default';

// CEO Policy - Codex for orchestrator, Arlaii for all workers
// Arlaii provider from: ~/.pi/agent/models.json
const CEO_POLICY: ModelWorkflowPolicy = {
  id: 'ceo_policy',
  name: 'CEO Orchestrator Policy',
  roleDefaults: {
    // CEO Orchestrator uses Codex for strategic coordination
    orchestrator: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'high' },
    // All worker roles use Arlaii (from ~/.pi/agent/models.json)
    planner: { providerId: 'arliai', modelId: 'GLM-4.7', thinkingLevel: 'medium' },
    scout: { providerId: 'arliai', modelId: 'Gemma-4-31B-it' },
    worker: { providerId: 'arliai', modelId: 'GLM-4.7' },
    reviewer: { providerId: 'arliai', modelId: 'GLM-4.7', thinkingLevel: 'medium' },
    validator: { providerId: 'arliai', modelId: 'Gemma-4-31B-it' },
    researcher: { providerId: 'arliai', modelId: 'Qwen3.5-27B-Derestricted', thinkingLevel: 'medium' },
    primary: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'high' },
  },
  fallbackChain: [
    { providerId: 'openai-codex', modelId: 'gpt-5.4' },
    { providerId: 'openai-codex', modelId: 'gpt-5.4-mini' },
    // Fallback to Arlaii if Codex fails
    { providerId: 'arliai', modelId: 'Gemma-4-31B-it' },
  ],
  circuitBreaker: { failureThreshold: 3, cooldownMs: 60_000 },
};

const DEFAULT_POLICY: ModelWorkflowPolicy = {
  id: DEFAULT_POLICY_ID,
  name: 'Default',
  roleDefaults: {
    orchestrator: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'high' },
    planner: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'medium' },
    scout: { providerId: 'openai-codex', modelId: 'gpt-5.4-mini' },
    worker: { providerId: 'openai-codex', modelId: 'gpt-5.4' },
    reviewer: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'medium' },
    validator: { providerId: 'openai-codex', modelId: 'gpt-5.4-mini' },
    researcher: { providerId: 'openai-codex', modelId: 'gpt-5.5', thinkingLevel: 'medium' },
    primary: { providerId: 'openai-codex', modelId: 'gpt-5.4' },
  },
  fallbackChain: [
    { providerId: 'openai-codex', modelId: 'gpt-5.4' },
    { providerId: 'openai-codex', modelId: 'gpt-5.4-mini' },
    { providerId: 'openai-codex', modelId: 'gpt-5.3-codex-spark' },
  ],
  circuitBreaker: { failureThreshold: 3, cooldownMs: 60_000 },
};

function healthKey(providerId: string, modelId: string): string {
  return `${providerId}::${modelId}`;
}

function candidateKey(pref: ModelPreference): string {
  return healthKey(pref.providerId, pref.modelId);
}

export class ProviderPolicyManager extends EventEmitter {
  private readonly policies = new Map<string, ModelWorkflowPolicy>();
  private readonly health = new Map<string, ProviderHealth>();

  constructor(policies: ModelWorkflowPolicy[] = []) {
    super();
    // Register CEO policy first (it's the recommended default for power users)
    this.registerPolicy(CEO_POLICY);
    this.registerPolicy(DEFAULT_POLICY);
    for (const policy of policies) {
      this.registerPolicy(policy);
    }
  }

  override on<K extends keyof ProviderPolicyManagerEvents>(
    event: K,
    listener: ProviderPolicyManagerEvents[K],
  ): this {
    return super.on(event, listener);
  }

  registerPolicy(policy: ModelWorkflowPolicy): void {
    this.policies.set(policy.id, policy);
  }

  getPolicy(id: string): ModelWorkflowPolicy | undefined {
    return this.policies.get(id);
  }

  listPolicies(): ModelWorkflowPolicy[] {
    return [...this.policies.values()];
  }

  resolveModel(
    policyId: string,
    role: string,
    _opts?: { excludeProbeFor?: string },
  ): ModelResolution {
    const policy = this.policies.get(policyId);
    if (!policy) {
      throw new Error(`Unknown model workflow policy: '${policyId}'`);
    }

    const roleDefault = policy.roleDefaults[role];
    const candidates: ModelPreference[] = [];
    const seen = new Set<string>();

    const pushCandidate = (pref: ModelPreference) => {
      const key = candidateKey(pref);
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push(pref);
    };

    if (roleDefault) pushCandidate(roleDefault);
    for (const pref of policy.fallbackChain) pushCandidate(pref);

    if (candidates.length === 0) {
      throw new Error(
        `No model candidates for role '${role}' under policy '${policyId}' (no role default and empty fallback chain)`,
      );
    }

    const states = candidates.map((pref) => this.getCurrentHealth(pref));

    let selectedIndex = -1;
    for (let i = 0; i < states.length; i++) {
      const state = states[i]!.state;
      if (state === 'closed' || state === 'half_open') {
        selectedIndex = i;
        break;
      }
    }

    // All candidates are circuit-open: nothing left to try, so fall back to
    // the first candidate as a best-effort attempt rather than failing outright.
    if (selectedIndex === -1) {
      selectedIndex = 0;
    }

    const fallbackOrdinal = (i: number) => (roleDefault ? i : i + 1);

    const attempts: ModelAttempt[] = candidates.map((pref, i) => {
      if (i === selectedIndex) {
        return { preference: pref, skipped: false };
      }
      const skipReason = states[i]!.state === 'open' ? 'circuit_open' : 'circuit_half_open_pending';
      return { preference: pref, skipped: true, skipReason };
    });

    let reason: string;
    const allOpen = states.every((h) => h.state === 'open');
    if (allOpen) {
      reason = `All candidates circuit-open; using role default as best-effort for policy '${policyId}'`;
    } else if (selectedIndex === 0 && roleDefault) {
      reason = `Role default for '${role}' under policy '${policyId}'`;
    } else if (selectedIndex === 0 && !roleDefault) {
      reason = `Fallback #1 for policy '${policyId}' — no role default for '${role}'`;
    } else {
      reason = `Fallback #${fallbackOrdinal(selectedIndex)} for policy '${policyId}' — role default circuit open`;
    }

    return {
      policyId,
      role,
      selected: candidates[selectedIndex]!,
      reason,
      attempts,
    };
  }

  reportSuccess(providerId: string, modelId: string): void {
    const key = healthKey(providerId, modelId);
    const current = this.health.get(key) ?? this.freshHealth(providerId, modelId);
    const wasOpenOrHalfOpen = current.state === 'open' || current.state === 'half_open';

    current.lastSuccessAt = Date.now();
    current.consecutiveFailures = 0;

    if (wasOpenOrHalfOpen) {
      current.state = 'closed';
      delete current.openedAt;
      delete current.nextProbeAt;
      this.health.set(key, current);
      this.emit('circuit_state_changed', { ...current });
      return;
    }

    this.health.set(key, current);
  }

  reportFailure(providerId: string, modelId: string, errorClass: RetryClass, policyId?: string): void {
    const key = healthKey(providerId, modelId);
    const current = this.health.get(key) ?? this.freshHealth(providerId, modelId);

    if (errorClass === 'non_retryable') {
      // Non-retryable errors (auth/config issues) shouldn't trip the breaker —
      // retrying the same provider won't help, but the provider itself may be fine.
      current.lastFailureAt = Date.now();
      this.health.set(key, current);
      return;
    }

    current.consecutiveFailures += 1;
    current.lastFailureAt = Date.now();

    const { failureThreshold, cooldownMs } = this.circuitBreakerConfig(policyId);

    if (current.state === 'half_open') {
      current.state = 'open';
      current.openedAt = Date.now();
      current.nextProbeAt = current.openedAt + cooldownMs;
      this.health.set(key, current);
      this.emit('circuit_state_changed', { ...current });
      return;
    }

    if (current.state === 'closed' && current.consecutiveFailures >= failureThreshold) {
      current.state = 'open';
      current.openedAt = Date.now();
      current.nextProbeAt = current.openedAt + cooldownMs;
      this.health.set(key, current);
      this.emit('circuit_state_changed', { ...current });
      return;
    }

    this.health.set(key, current);
  }

  getHealth(providerId?: string, modelId?: string): ProviderHealth[] {
    if (providerId !== undefined && modelId !== undefined) {
      const existing = this.health.get(healthKey(providerId, modelId));
      if (!existing) return [];
      return [{ ...this.maybeTransitionToHalfOpen(existing) }];
    }

    return [...this.health.values()].map((h) => ({ ...this.maybeTransitionToHalfOpen(h) }));
  }

  private getCurrentHealth(pref: ModelPreference): ProviderHealth {
    const key = candidateKey(pref);
    const existing = this.health.get(key) ?? this.freshHealth(pref.providerId, pref.modelId);
    return this.maybeTransitionToHalfOpen(existing);
  }

  private maybeTransitionToHalfOpen(health: ProviderHealth): ProviderHealth {
    if (health.state === 'open' && health.nextProbeAt !== undefined && Date.now() >= health.nextProbeAt) {
      health.state = 'half_open';
      this.health.set(healthKey(health.providerId, health.modelId), health);
      this.emit('circuit_state_changed', { ...health });
    }
    return health;
  }

  private freshHealth(providerId: string, modelId: string): ProviderHealth {
    const fresh: ProviderHealth = {
      providerId,
      modelId,
      state: 'closed' as CircuitState,
      consecutiveFailures: 0,
    };
    this.health.set(healthKey(providerId, modelId), fresh);
    return fresh;
  }

  private circuitBreakerConfig(policyId?: string): { failureThreshold: number; cooldownMs: number } {
    const policy = (policyId && this.policies.get(policyId)) || this.policies.get(DEFAULT_POLICY_ID);
    return policy?.circuitBreaker ?? DEFAULT_POLICY.circuitBreaker;
  }
}
