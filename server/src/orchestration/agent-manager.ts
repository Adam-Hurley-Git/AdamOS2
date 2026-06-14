import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import type { Message, PiEvent, SessionSummary, ModelSelection, TextBlock } from '../types.js';
import type { AgentInstance, AgentState, RunRecord } from './types.js';
import type { RunGraph } from './run-graph.js';
import type { ProviderPolicyManager } from '../providers/provider-policy-manager.js';
import type { ModelResolution } from '../providers/types.js';
import type { AgentProfileService } from '../catalog/agent-profile-service.js';
import type { PersonalityService } from '../catalog/personality-service.js';
import type { ContextPolicyService } from '../catalog/context-policy-service.js';

export interface AgentRuntime {
  createSession(cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<SessionSummary | null>;
  prompt(
    request: { sessionPath: string; message: string; cwd?: string; model?: ModelSelection; thinkingLevel?: string; systemPrompt?: string },
    onEvent: (sessionPath: string, event: PiEvent) => void,
  ): Promise<SessionSummary | null>;
}

export interface AgentManagerEvents {
  agent_status: (agent: AgentInstance) => void;
  model_resolved: (payload: { sessionPath: string; runId: string; resolution: ModelResolution }) => void;
}

export interface CreateAgentOpts {
  cwd: string;
  profileId?: string;
  modelPolicy?: string;
  task?: string;
}

export interface RunTaskOpts {
  parentRunId?: string;
  evidence?: string[];
}

function cloneAgent(agent: AgentInstance): AgentInstance {
  return { ...agent };
}

export class AgentManager extends EventEmitter {
  private agents = new Map<string, AgentInstance>();

  constructor(
    private readonly runtime: AgentRuntime,
    private readonly runGraph: RunGraph,
    private readonly providerPolicyManager: ProviderPolicyManager,
    private readonly agentProfileService?: AgentProfileService,
    private readonly personalityService?: PersonalityService,
    private readonly contextPolicyService?: ContextPolicyService,
    private readonly defaultPolicyId: string = 'default',
  ) {
    super();
  }

  override on<K extends keyof AgentManagerEvents>(event: K, listener: AgentManagerEvents[K]): this {
    return super.on(event, listener);
  }

  async createAgent(role: string, opts: CreateAgentOpts): Promise<AgentInstance> {
    const summary = await this.runtime.createSession(opts.cwd, () => {});
    if (!summary) {
      throw new Error(`createAgent: createSession returned null for cwd "${opts.cwd}"`);
    }

    let actualRole = role;
    let actualPolicy = opts.modelPolicy ?? this.defaultPolicyId;

    if (opts.profileId && this.agentProfileService) {
      const profile = this.agentProfileService.list().find((p) => p.id === opts.profileId);
      if (profile) {
        actualRole = profile.role;
        actualPolicy = profile.modelWorkflowPolicyId;
      }
    }

    const now = Date.now();
    const agent: AgentInstance = {
      agentId: randomUUID(),
      role: actualRole,
      profileId: opts.profileId,
      sessionId: summary.sessionId,
      sessionPath: summary.path,
      cwd: opts.cwd,
      modelPolicy: actualPolicy,
      state: 'idle',
      createdAt: now,
      updatedAt: now,
      task: opts.task,
    };

    this.agents.set(agent.agentId, agent);
    this.emit('agent_status', cloneAgent(agent));
    return cloneAgent(agent);
  }

  getAgent(agentId: string): AgentInstance | undefined {
    const agent = this.agents.get(agentId);
    return agent ? cloneAgent(agent) : undefined;
  }

  listAgents(): AgentInstance[] {
    return [...this.agents.values()].map(cloneAgent);
  }

  updateAgentState(agentId: string, state: AgentState): AgentInstance {
    const agent = this.getAgentOrThrow(agentId);
    agent.state = state;
    agent.updatedAt = Date.now();
    this.emit('agent_status', cloneAgent(agent));
    return cloneAgent(agent);
  }

  terminateAgent(agentId: string): void {
    const agent = this.getAgentOrThrow(agentId);
    agent.state = 'completed';
    agent.updatedAt = Date.now();
    this.emit('agent_status', cloneAgent(agent));
    this.agents.delete(agentId);
  }

  async runTask(agentId: string, objective: string, opts: RunTaskOpts = {}): Promise<RunRecord> {
    const agent = this.getAgentOrThrow(agentId);

    const resolution = this.providerPolicyManager.resolveModel(agent.modelPolicy, agent.role);

    let systemPrompt: string | undefined;
    if (agent.profileId && this.agentProfileService && this.personalityService) {
      const profile = this.agentProfileService.list().find((p) => p.id === agent.profileId);
      if (profile) {
        const personality = this.personalityService.list().find((p) => p.id === profile.personalityId);
        if (personality?.systemPromptLayers && personality.systemPromptLayers.length > 0) {
          systemPrompt = personality.systemPromptLayers.join('\n\n');
        }
      }
    }

    const run = this.runGraph.createRun({
      parentRunId: opts.parentRunId,
      sessionId: agent.sessionPath,
      agentId,
      role: agent.role,
      objective,
      modelPolicy: agent.modelPolicy,
      evidence: opts.evidence,
    });
    this.emit('model_resolved', {
      sessionPath: agent.sessionPath,
      runId: run.runId,
      resolution,
    });
    this.runGraph.transition(run.runId, 'active');

    agent.state = 'active';
    agent.task = objective;
    agent.updatedAt = Date.now();
    this.emit('agent_status', cloneAgent(agent));

    const assistantMessages = new Map<string, Message>();
    const messageOrder: string[] = [];
    const onEvent = (_sessionPath: string, event: PiEvent) => {
      if ((event.type === 'message_start' || event.type === 'message_update') && event.message) {
        const message = event.message as Message;
        if (message.role === 'assistant') {
          if (!assistantMessages.has(message.id)) {
            messageOrder.push(message.id);
          }
          assistantMessages.set(message.id, message);
        }
      }
    };

    try {
      await this.runtime.prompt(
        {
          sessionPath: agent.sessionPath,
          message: objective,
          cwd: agent.cwd,
          model: { provider: resolution.selected.providerId, modelId: resolution.selected.modelId },
          thinkingLevel: resolution.selected.thinkingLevel,
          systemPrompt,
        },
        onEvent,
      );
    } catch (err) {
      this.providerPolicyManager.reportFailure(
        resolution.selected.providerId,
        resolution.selected.modelId,
        'retryable',
        agent.modelPolicy,
      );
      this.runGraph.transition(run.runId, 'failed', {
        result: { summary: (err as Error).message, success: false },
      });
      agent.state = 'failed';
      agent.updatedAt = Date.now();
      this.emit('agent_status', cloneAgent(agent));
      // Re-throw so the orchestration executor can react to step failure
      // (e.g. abort/retry a chain) rather than treating this as success.
      throw err;
    }

    this.providerPolicyManager.reportSuccess(resolution.selected.providerId, resolution.selected.modelId);

    const text = messageOrder
      .map((id) => assistantMessages.get(id)!)
      .map((message) =>
        message.content
          .filter((block): block is TextBlock => block.type === 'text')
          .map((block) => block.text)
          .join(''),
      )
      .join('\n\n')
      .trim();
    const summary = text.length > 0 ? text : '(no text output)';

    this.runGraph.transition(run.runId, 'completed', {
      result: { summary, success: true },
      evidence: [summary],
    });

    agent.state = 'completed';
    agent.updatedAt = Date.now();
    this.emit('agent_status', cloneAgent(agent));

    return this.runGraph.getRun(run.runId)!;
  }

  private getAgentOrThrow(agentId: string): AgentInstance {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent "${agentId}" not found`);
    }
    return agent;
  }
}
