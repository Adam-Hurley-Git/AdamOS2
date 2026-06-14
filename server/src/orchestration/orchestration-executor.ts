import type { AgentManager } from './agent-manager.js';
import type { OrchestrationNode, OrchestrationRequest, RunRecord } from './types.js';

interface NodeResult {
  /** Every RunRecord produced by this node and its descendants, in completion order. */
  runs: RunRecord[];
  /** The run whose id becomes `parentRunId` for the next sibling step. */
  representativeRunId: string;
  /** Evidence strings handed to the next step. */
  evidence: string[];
}

interface ExecContext {
  cwd: string;
  parentRunId?: string;
  evidence: string[];
}

export class OrchestrationExecutor {
  constructor(private readonly agentManager: AgentManager) {}

  /**
   * `request.async` is informational only: this method always runs the tree
   * to completion. A future server-side caller may choose not to await this
   * promise and respond to the client immediately instead.
   */
  async execute(request: OrchestrationRequest): Promise<RunRecord> {
    // Scoped per top-level execute() call so concurrent orchestrations don't
    // share/reuse each other's agents.
    const agentCache = new Map<string, string>();
    const result = await this.executeNode(request.root, {
      cwd: request.cwd,
      parentRunId: request.parentRunId,
      evidence: [],
    }, agentCache);

    return result.runs.find((r) => r.runId === result.representativeRunId)!;
  }

  private async executeNode(
    node: OrchestrationNode,
    ctx: ExecContext,
    agentCache: Map<string, string>,
  ): Promise<NodeResult> {
    switch (node.kind) {
      case 'task':
        return this.executeTask(node, ctx, agentCache);
      case 'chain':
        return this.executeChain(node, ctx, agentCache);
      case 'parallel':
        return this.executeParallel(node, ctx, agentCache);
    }

    throw new Error(`Unsupported orchestration node kind: ${(node as OrchestrationNode).kind}`);
  }

  private async executeTask(
    node: OrchestrationNode & { kind: 'task' },
    ctx: ExecContext,
    agentCache: Map<string, string>,
  ): Promise<NodeResult> {
    const cacheKey = `${node.agent}::${node.profileId ?? ''}`;
    let agentId = agentCache.get(cacheKey);
    if (!agentId) {
      const agent = await this.agentManager.createAgent(node.agent, {
        cwd: ctx.cwd,
        profileId: node.profileId,
      });
      agentId = agent.agentId;
      agentCache.set(cacheKey, agentId);
    }
    if (!agentId) {
      throw new Error(`Failed to resolve agent for role "${node.agent}"`);
    }
    const resolvedAgentId = agentId;

    const objective = node.task.replace(/\{previous\}/g, ctx.evidence.join('\n\n'));
    const run = await this.agentManager.runTask(resolvedAgentId, objective, {
      parentRunId: ctx.parentRunId,
      evidence: ctx.evidence.length > 0 ? ctx.evidence : undefined,
    });

    return {
      runs: [run],
      representativeRunId: run.runId,
      evidence: run.result ? [run.result.summary] : [],
    };
  }

  private async executeChain(
    node: OrchestrationNode & { kind: 'chain' },
    ctx: ExecContext,
    agentCache: Map<string, string>,
  ): Promise<NodeResult> {
    if (node.steps.length === 0) {
      throw new Error('Cannot execute an empty chain node: at least one step is required');
    }

    const runs: RunRecord[] = [];
    let stepCtx: ExecContext = ctx;
    let last: NodeResult | undefined;

    for (const step of node.steps) {
      last = await this.executeNode(step, stepCtx, agentCache);
      runs.push(...last.runs);
      stepCtx = { cwd: ctx.cwd, parentRunId: last.representativeRunId, evidence: last.evidence };
    }

    return { runs, representativeRunId: last!.representativeRunId, evidence: last!.evidence };
  }

  private async executeParallel(
    node: OrchestrationNode & { kind: 'parallel' },
    ctx: ExecContext,
    agentCache: Map<string, string>,
  ): Promise<NodeResult> {
    if (node.branches.length === 0) {
      throw new Error('Cannot execute an empty parallel node: at least one branch is required');
    }

    const concurrency = node.concurrency ?? node.branches.length;
    const results: NodeResult[] = new Array(node.branches.length);

    // Promise.all semantics: if any branch rejects, this rejects once that
    // branch settles, but other in-flight branches keep running to completion
    // in the background (their outcomes are still recorded in RunGraph via
    // AgentManager.runTask). Cancellation is out of scope for V1.
    for (let start = 0; start < node.branches.length; start += concurrency) {
      const batch = node.branches.slice(start, start + concurrency);
      const batchResults = await Promise.all(
        batch.map((branch: OrchestrationNode) => this.executeNode(branch, ctx, agentCache)),
      );
      batchResults.forEach((result: NodeResult, index: number) => (results[start + index] = result));
    }

    return {
      runs: results.flatMap((r) => r.runs),
      // First branch anchors lineage for whatever follows this node in a chain.
      representativeRunId: results[0].representativeRunId,
      evidence: results.flatMap((r) => r.evidence),
    };
  }
}
