import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderPolicyManager } from '../providers/provider-policy-manager.js';
import type { ModelWorkflowPolicy } from '../providers/types.js';

test('default policy is registered with expected role defaults', () => {
  const manager = new ProviderPolicyManager();
  const policy = manager.getPolicy('default');
  assert.ok(policy);
  assert.equal(policy!.name, 'Default');

  const resolution = manager.resolveModel('default', 'worker');
  assert.deepEqual(resolution.selected, { providerId: 'openai-codex', modelId: 'gpt-5.4' });
  assert.equal(resolution.attempts.length, 3);
  assert.equal(resolution.attempts[0]!.skipped, false);
});

test('unknown role falls back to the fallback chain', () => {
  const manager = new ProviderPolicyManager();
  const resolution = manager.resolveModel('default', 'totally_unknown_role');
  assert.deepEqual(resolution.selected, { providerId: 'openai-codex', modelId: 'gpt-5.4' });
  assert.equal(resolution.attempts.length, 3);
  assert.equal(resolution.attempts[0]!.skipped, false);
});

test('unknown policy id throws', () => {
  const manager = new ProviderPolicyManager();
  assert.throws(() => manager.resolveModel('nonexistent', 'worker'), /Unknown model workflow policy/);
});

test('circuit breaker trips role default and resolveModel selects fallback', () => {
  const manager = new ProviderPolicyManager();
  const { providerId, modelId } = manager.getPolicy('default')!.roleDefaults['worker']!;

  manager.reportFailure(providerId, modelId, 'retryable');
  manager.reportFailure(providerId, modelId, 'retryable');
  manager.reportFailure(providerId, modelId, 'retryable');

  const resolution = manager.resolveModel('default', 'worker');
  assert.notDeepEqual(resolution.selected, { providerId, modelId });

  const trippedAttempt = resolution.attempts.find(
    (attempt) => attempt.preference.providerId === providerId && attempt.preference.modelId === modelId,
  );
  assert.ok(trippedAttempt);
  assert.equal(trippedAttempt!.skipped, true);
  assert.ok(trippedAttempt!.skipReason);
});

test('reportSuccess resets failures and closes an open circuit', () => {
  const manager = new ProviderPolicyManager();
  const { providerId, modelId } = manager.getPolicy('default')!.roleDefaults['worker']!;

  manager.reportFailure(providerId, modelId, 'retryable');
  manager.reportFailure(providerId, modelId, 'retryable');
  manager.reportFailure(providerId, modelId, 'retryable');

  const openedHealth = manager.getHealth(providerId, modelId)[0]!;
  assert.equal(openedHealth.state, 'open');

  let emitted: unknown;
  manager.on('circuit_state_changed', (health) => {
    emitted = health;
  });

  manager.reportSuccess(providerId, modelId);

  const health = manager.getHealth(providerId, modelId)[0]!;
  assert.equal(health.state, 'closed');
  assert.equal(health.consecutiveFailures, 0);
  assert.ok(emitted);
  assert.equal((emitted as { state: string }).state, 'closed');
});

test('half-open probe becomes available once cooldown elapses', () => {
  const policy: ModelWorkflowPolicy = {
    id: 'fast-cooldown',
    name: 'Fast Cooldown',
    roleDefaults: {
      worker: { providerId: 'anthropic', modelId: 'claude-sonnet-4-6' },
    },
    fallbackChain: [{ providerId: 'anthropic', modelId: 'claude-haiku-4-5-20251001' }],
    circuitBreaker: { failureThreshold: 1, cooldownMs: 0 },
  };

  const manager = new ProviderPolicyManager([policy]);
  const { providerId, modelId } = policy.roleDefaults['worker']!;

  manager.reportFailure(providerId, modelId, 'retryable', 'fast-cooldown');

  // With cooldownMs: 0, the circuit is immediately eligible for a half-open
  // probe — the lazy open->half_open transition fires on the very next read.
  const health = manager.getHealth(providerId, modelId)[0]!;
  assert.equal(health.state, 'half_open');

  const resolution = manager.resolveModel('fast-cooldown', 'worker');
  assert.deepEqual(resolution.selected, { providerId, modelId });
  assert.equal(resolution.attempts[0]!.skipped, false);
});

test('non-retryable failures do not affect circuit breaker state', () => {
  const manager = new ProviderPolicyManager();
  const { providerId, modelId } = manager.getPolicy('default')!.roleDefaults['worker']!;

  manager.reportFailure(providerId, modelId, 'non_retryable');
  manager.reportFailure(providerId, modelId, 'non_retryable');
  manager.reportFailure(providerId, modelId, 'non_retryable');

  const health = manager.getHealth(providerId, modelId)[0]!;
  assert.equal(health.consecutiveFailures, 0);
  assert.equal(health.state, 'closed');
});
