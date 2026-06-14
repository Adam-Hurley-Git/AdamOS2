export const CONTROL_PLANE_PROTOCOL_VERSION = 1 as const;

export type ControlPlaneProtocolVersion = typeof CONTROL_PLANE_PROTOCOL_VERSION;
export type RuntimeTransport = 'rpc_legacy' | 'sdk_runtime';
export type SessionStatus = 'running' | 'done' | 'error';

export interface SessionSummary {
  path: string;
  sessionId?: string;
  name: string;
  cwd: string;
  status: SessionStatus;
  updatedAt: string;
  messageCount?: number;
  lastMessage?: string;
  parentSessionPath?: string;
  lineage?: SessionLineageSummary;
  assignments?: SessionAssignmentSummary;
  runtime?: SessionRuntimeSummary;
  activeRunCount?: number;
  pinned?: boolean;
  lastViewedAt?: string;
}

export interface ModelSelection {
  provider: string;
  modelId: string;
}

export interface RuntimeOwnershipRecord {
  capability: string;
  owner: string;
  primaryPath: RuntimeTransport;
  temporaryFallback?: RuntimeTransport;
  exitCondition?: string;
}

export interface SessionAssignmentSummary {
  personalityId?: string;
  contextPolicyId?: string;
  modelWorkflowPolicyId?: string;
  packageIds?: string[];
  templateIds?: string[];
  skillIds?: string[];
}

export interface SessionLineageSummary {
  parentSessionPath?: string;
  forkedFromSessionPath?: string;
  clonedFromSessionPath?: string;
}

export interface SessionRuntimeSummary {
  providerId?: string;
  modelId?: string;
  modelLabel?: string;
  thinkingLevel?: string;
  queue?: {
    steeringCount: number;
    followUpCount: number;
  };
  compaction?: {
    phase: 'idle' | 'start' | 'end';
    reason?: string;
    willRetry?: boolean;
    errorMessage?: string;
  };
  retry?: {
    phase: 'idle' | 'start' | 'end';
    attempt?: number;
    maxAttempts?: number;
    success?: boolean;
    finalError?: string;
  };
  extensionTitle?: string;
}

export interface SessionSidecarMetadata {
  sessionPath: string;
  sessionId?: string;
  cwd?: string;
  assignments?: SessionAssignmentSummary;
  lineage?: SessionLineageSummary;
  orchestration?: {
    activeRunIds?: string[];
    lastRunId?: string;
  };
  ui?: {
    pinned?: boolean;
    lastViewedAt?: string;
  };
  timestamps: {
    createdAt: string;
    updatedAt: string;
    lastRuntimeSyncAt?: string;
  };
}

// ---------------------------------------------------------------------------
// Catalog domain (Wave 3 foundation)
// ---------------------------------------------------------------------------

export interface CatalogSourceInfoRecord {
  source: string;
  scope: 'user' | 'project' | 'temporary';
  origin: 'package' | 'top-level';
  baseDir?: string;
}

export interface ExtensionRecord {
  id: string;
  path: string;
  resolvedPath: string;
  sourceInfo: CatalogSourceInfoRecord;
  toolNames: string[];
  commandNames: string[];
  flagNames: string[];
  shortcutCount: number;
}

export interface SkillRecord {
  id: string;
  name: string;
  description: string;
  filePath: string;
  baseDir: string;
  sourceInfo: CatalogSourceInfoRecord;
  disableModelInvocation: boolean;
}

export interface PromptTemplateRecord {
  id: string;
  name: string;
  description: string;
  argumentHint?: string;
  filePath: string;
  sourceInfo: CatalogSourceInfoRecord;
}

export interface PackageRecord {
  id: string;
  source: string;
  scope: 'user' | 'project';
  filtered: boolean;
  installedPath?: string;
  resourceCounts: {
    extensions: number;
    skills: number;
    prompts: number;
    themes: number;
  };
}

export interface PersonalityRecord {
  id: string;
  name: string;
  description: string;
  systemPromptLayers?: string[];
  appendedGuidance?: string;
  modelDefault?: ModelPreference;
  recommendedSkillIds?: string[];
  promptTemplateIds?: string[];
  packageDependencyIds?: string[];
  contextPolicyId?: string;
  orchestrationDefaults?: {
    preferredChainPattern?: string;
    defaultAgentRoles?: string[];
  };
}

export interface ContextPolicyRecord {
  id: string;
  name: string;
  includedContextSources?: string[];
  excludedContextSources?: string[];
  compactionPreference?: string;
  autoCompaction?: boolean;
}

export interface AgentProfileRecord {
  id: string;
  name: string;
  role: AgentRole;
  personalityId: string;
  modelWorkflowPolicyId: string;
  contextPolicyId: string;
  recommendedSkillIds?: string[];
  packageDependencyIds?: string[];
  customPromptLayer?: string;
  workspaceScope: WorkspaceScope;
}

export interface CatalogSnapshot {
  cwd: string;
  extensions: ExtensionRecord[];
  skills: SkillRecord[];
  promptTemplates: PromptTemplateRecord[];
  packages: PackageRecord[];
  personalities: PersonalityRecord[];
  contextPolicies: ContextPolicyRecord[];
  agentProfiles: AgentProfileRecord[];
  contextFiles: Array<{
    path: string;
    contentPreview: string;
  }>;
}

// ---------------------------------------------------------------------------
// Extension UI bridge domain (Wave 2)
// Browser-safe host for session extension interactions.
// ---------------------------------------------------------------------------

export type ExtensionDialogRequest =
  | {
      id: string;
      method: 'select';
      title: string;
      options: string[];
      timeoutMs?: number;
    }
  | {
      id: string;
      method: 'confirm';
      title: string;
      message: string;
      timeoutMs?: number;
    }
  | {
      id: string;
      method: 'input';
      title: string;
      placeholder?: string;
      timeoutMs?: number;
    }
  | {
      id: string;
      method: 'editor';
      title: string;
      prefill?: string;
    };

export type ExtensionDialogResponse =
  | { id: string; value: string }
  | { id: string; confirmed: boolean }
  | { id: string; cancelled: true };

export interface ExtensionNotificationRecord {
  id: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  createdAt: number;
}

export interface ExtensionUnsupportedActionRecord {
  id: string;
  method: string;
  message: string;
  createdAt: number;
}

export interface ExtensionWidgetRecord {
  key: string;
  placement: 'aboveEditor' | 'belowEditor';
  lines: string[];
}

export interface ExtensionUiState {
  sessionPath: string;
  title?: string;
  editorText?: string;
  statuses: Record<string, string>;
  widgets: ExtensionWidgetRecord[];
  notifications: ExtensionNotificationRecord[];
  unsupportedActions: ExtensionUnsupportedActionRecord[];
  pendingRequest?: ExtensionDialogRequest;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Orchestration domain (Wave 1)
// See docs/control-plane/RESOURCE_AND_ORCHESTRATION_SPEC.md section 3.
// ---------------------------------------------------------------------------

export type AgentState = 'idle' | 'active' | 'waiting' | 'completed' | 'failed';

/** A running Pi session with a role, managed by the AgentManager. */
export interface AgentInstance {
  agentId: string;
  role: string;
  profileId?: string;
  sessionId?: string;
  sessionPath: string;
  cwd: string;
  modelPolicy: string;
  state: AgentState;
  createdAt: number;
  updatedAt: number;
  task?: string;
}

export type RunState =
  | 'queued'
  | 'active'
  | 'waiting_for_input'
  | 'waiting_for_parent'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface PendingDecision {
  id: string;
  runId: string;
  prompt: string;
  options?: string[];
  createdAt: number;
}

export interface RunResult {
  summary: string;
  artifacts?: string[];
  success: boolean;
}

/** A single execution unit within an orchestration. */
export interface RunRecord {
  runId: string;
  parentRunId?: string;
  sessionId: string;
  agentId: string;
  role: string;
  objective: string;
  modelPolicy: string;
  state: RunState;
  timestamps: {
    created: number;
    started?: number;
    ended?: number;
  };
  result?: RunResult;
  /** Evidence text handed off from the previous step in a chain. */
  evidence?: string[];
  decisions?: PendingDecision[];
}

export type WorkspaceScope = 'full' | 'read_only' | 'worktree';

/** A single orchestration task: one agent role executing one objective. */
export interface OrchestrationTaskNode {
  kind: 'task';
  agent: string;
  task: string;
  profileId?: string;
  workspaceScope?: WorkspaceScope;
}

/** Sequential execution; each step receives the previous step's result as evidence. */
export interface OrchestrationChainNode {
  kind: 'chain';
  steps: OrchestrationNode[];
}

/** Concurrent execution of nodes with an optional concurrency limit. */
export interface OrchestrationParallelNode {
  kind: 'parallel';
  branches: OrchestrationNode[];
  concurrency?: number;
}

export type OrchestrationNode =
  | OrchestrationTaskNode
  | OrchestrationChainNode
  | OrchestrationParallelNode;

/** Top-level request accepted by the orchestration executor. */
export interface OrchestrationRequest {
  root: OrchestrationNode;
  cwd: string;
  /** If true, the executor returns immediately and runs in the background. */
  async?: boolean;
  parentRunId?: string;
}

// ---------------------------------------------------------------------------
// Provider policy domain (Wave 1)
// See docs/control-plane/RESOURCE_AND_ORCHESTRATION_SPEC.md section 4.
// ---------------------------------------------------------------------------

export type ThinkingLevel = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';

export type AgentRole = 'orchestrator' | 'scout' | 'planner' | 'worker' | 'reviewer' | 'validator' | 'researcher';

/** A concrete provider/model choice, optionally with a thinking level and reasoning profile. */
export interface ModelPreference {
  providerId: string;
  modelId: string;
  thinkingLevel?: ThinkingLevel;
  reasoningProfile?: string;
}

export interface CircuitBreakerConfig {
  /** Number of consecutive failures before the circuit opens. */
  failureThreshold: number;
  /** Time the circuit stays open before allowing a half-open probe. */
  cooldownMs: number;
}

/**
 * A named, data-driven routing policy: role -> preferred model, plus a
 * shared fallback chain and circuit breaker config used when the role
 * default (or any fallback) is unavailable.
 */
export interface ModelWorkflowPolicy {
  id: string;
  name: string;
  roleDefaults: Record<string, ModelPreference>;
  fallbackChain: ModelPreference[];
  circuitBreaker: CircuitBreakerConfig;
}

export type CircuitState = 'closed' | 'open' | 'half_open';

/** Per provider+model health/circuit-breaker state. */
export interface ProviderHealth {
  providerId: string;
  modelId: string;
  state: CircuitState;
  consecutiveFailures: number;
  lastFailureAt?: number;
  lastSuccessAt?: number;
  openedAt?: number;
  nextProbeAt?: number;
}

export type RetryClass = 'retryable' | 'non_retryable';

/** One candidate considered while resolving a model, for "why this model" UI. */
export interface ModelAttempt {
  preference: ModelPreference;
  skipped: boolean;
  skipReason?: string;
}

/** Result of resolving a model for a role under a policy. */
export interface ModelResolution {
  policyId: string;
  role: string;
  selected: ModelPreference;
  /** Human-readable explanation of why this model was selected. */
  reason: string;
  /** Ordered list of candidates considered (role default, then fallback chain). */
  attempts: ModelAttempt[];
}

export type ControlPlaneEvent =
  | { domain: 'runtime'; kind: 'activity'; phase: 'agent_start' | 'agent_end' | 'turn_start' | 'turn_end' }
  | { domain: 'runtime'; kind: 'queue'; steering: string[]; followUp: string[] }
  | {
      domain: 'runtime';
      kind: 'tool';
      phase: 'start' | 'update' | 'end';
      toolCallId: string;
      toolName: string;
      args?: Record<string, unknown>;
      partialResult?: Record<string, unknown> | null;
      result?: Record<string, unknown> | null;
      isError?: boolean;
    }
  | {
      domain: 'runtime';
      kind: 'compaction';
      phase: 'start' | 'end';
      reason?: string;
      result?: Record<string, unknown> | null;
      aborted?: boolean;
      willRetry?: boolean;
      errorMessage?: string;
    }
  | {
      domain: 'runtime';
      kind: 'retry';
      phase: 'start' | 'end';
      attempt?: number;
      maxAttempts?: number;
      delayMs?: number;
      errorMessage?: string;
      success?: boolean;
      finalError?: string;
    }
  | { domain: 'orchestration'; kind: 'run_created'; run: RunRecord }
  | { domain: 'orchestration'; kind: 'run_updated'; run: RunRecord }
  | { domain: 'orchestration'; kind: 'run_completed'; run: RunRecord }
  | { domain: 'orchestration'; kind: 'agent_status'; agent: AgentInstance }
  | { domain: 'provider'; kind: 'model_resolved'; runId: string; resolution: ModelResolution }
  | { domain: 'provider'; kind: 'circuit_state_changed'; health: ProviderHealth };

export type BrowserCommand =
  | { type: 'subscribe_session'; sessionPath: string }
  | { type: 'prompt'; sessionPath: string; message: string; model?: ModelSelection; thinkingLevel?: string; cwd?: string }
  | { type: 'steer'; sessionPath: string; message: string }
  | { type: 'abort'; sessionPath: string }
  | { type: 'compact'; sessionPath: string }
  | { type: 'fork'; sessionPath: string }
  | { type: 'follow_up'; sessionPath: string; message: string }
  | { type: 'get_available_models' }
  | { type: 'set_session_name'; sessionPath: string; name: string }
  | { type: 'new_session'; cwd: string }
  | { type: 'orchestrate'; request: OrchestrationRequest }
  | { type: 'list_agents' }
  | { type: 'list_runs' }
  | { type: 'list_policies' }
  | { type: 'list_catalog'; cwd?: string }
  | { type: 'extension_ui_response'; sessionPath: string; response: ExtensionDialogResponse }
  | { type: 'terminate_agent'; agentId: string }
  | { type: 'upsert_policy'; policy: ModelWorkflowPolicy }
  | { type: 'upsert_personality'; personality: PersonalityRecord }
  | { type: 'delete_personality'; id: string }
  | { type: 'upsert_context_policy'; contextPolicy: ContextPolicyRecord }
  | { type: 'delete_context_policy'; id: string }
  | { type: 'upsert_agent_profile'; agentProfile: AgentProfileRecord }
  | { type: 'delete_agent_profile'; id: string }
  | { type: 'answer_decision'; runId: string; decisionId: string; answer: string }
  | { type: 'assign_session'; sessionPath: string; assignments: SessionAssignmentSummary }
  | { type: 'open_terminal_in_session'; sessionPath: string };

export type ServerMessage =
  | { type: 'init'; protocolVersion: ControlPlaneProtocolVersion; runtimeTransport: RuntimeTransport; sessions: SessionSummary[]; connectionId: string }
  | { type: 'session_sync'; sessionPath: string; messages: unknown[]; hash: string; full: boolean }
  | { type: 'session_status_change'; sessionPath: string; status: SessionStatus }
  | { type: 'session_attached'; session: SessionSummary }
  | { type: 'sessions_changed'; sessions: SessionSummary[] }
  | { type: 'models_list'; models: Array<Record<string, unknown>> }
  | { type: 'agent_event'; sessionPath: string; event: Record<string, unknown> }
  | { type: 'control_plane_event'; sessionPath: string; event: ControlPlaneEvent }
  | { type: 'agents_list'; agents: AgentInstance[] }
  | { type: 'runs_list'; runs: RunRecord[] }
  | { type: 'policies_list'; policies: ModelWorkflowPolicy[]; health: ProviderHealth[] }
  | { type: 'catalog_snapshot'; catalog: CatalogSnapshot }
  | { type: 'extension_state'; sessionPath: string; state: ExtensionUiState }
  | { type: 'extension_ui_request'; sessionPath: string; request: ExtensionDialogRequest }
  | { type: 'terminal_opened'; sessionPath: string; success: boolean; error?: string }
  | { type: 'error'; message: string; code?: string };
