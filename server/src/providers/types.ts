// Provider policy types live in shared/control-plane-schema.ts (sent to the UI).
// This module re-exports them plus adds server-internal-only types.
export type {
  CircuitBreakerConfig,
  CircuitState,
  ModelAttempt,
  ModelPreference,
  ModelResolution,
  ModelWorkflowPolicy,
  ProviderHealth,
  RetryClass,
  ThinkingLevel,
} from '../../../shared/control-plane-schema.js';

import type { ProviderHealth } from '../../../shared/control-plane-schema.js';

export interface ProviderPolicyManagerEvents {
  circuit_state_changed: (health: ProviderHealth) => void;
}
