// Orchestration domain types live in shared/control-plane-schema.ts (sent to the UI).
// This module re-exports them plus adds server-internal-only types.
export type {
  AgentInstance,
  AgentState,
  OrchestrationChainNode,
  OrchestrationNode,
  OrchestrationParallelNode,
  OrchestrationRequest,
  OrchestrationTaskNode,
  PendingDecision,
  RunRecord,
  RunResult,
  RunState,
  WorkspaceScope,
} from '../../../shared/control-plane-schema.js';

import type { RunRecord } from '../../../shared/control-plane-schema.js';

export type AgentRole =
  | 'primary'
  | 'orchestrator'
  | 'scout'
  | 'planner'
  | 'worker'
  | 'reviewer'
  | 'validator'
  | 'researcher';

export interface OrchestrationExecutionHandle {
  /** Run ID of the root run for this orchestration. */
  rootRunId: string;
  /** Resolves once the whole orchestration tree finishes (sync or async). */
  done: Promise<RunRecord>;
}
