import test from 'node:test';
import assert from 'node:assert/strict';
import { AgentManager, type AgentRuntime } from '../orchestration/agent-manager.js';
import { RunGraph } from '../orchestration/run-graph.js';
import { ProviderPolicyManager } from '../providers/provider-policy-manager.js';
import type { PiEvent, SessionSummary, ModelSelection } from '../types.js';

class FakeRuntime implements AgentRuntime {
  async createSession(cwd: string, _onEvent: (sessionPath: string, event: PiEvent) => void): Promise<SessionSummary | null> {
    return {
      path: `/fake/${cwd}/session.jsonl`,
      sessionId: 'sess-1',
      name: 'New chat',
      cwd,
      status: 'done',
      updatedAt: new Date().toISOString(),
    };
  }

  async prompt(
    request: { sessionPath: string; message: string; cwd?: string; model?: ModelSelection; thinkingLevel?: string },
    onEvent: (sessionPath: string, event: PiEvent) => void,
  ): Promise<SessionSummary | null> {
    onEvent(request.sessionPath, { type: 'agent_start' });
    onEvent(request.sessionPath, {
      type: 'message_start',
      message: { id: 'm1', role: 'assistant', content: [{ type: 'text', text: 'Hello from agent', status: 'done' }] },
    });
    onEvent(request.sessionPath, { type: 'agent_end' });
    return null;
  }
}

class NullSessionRuntime implements AgentRuntime {
  async createSession(): Promise<SessionSummary | null> {
    return null;
  }
  async prompt(): Promise<SessionSummary | null> {
    return null;
  }
}

class FailingFakeRuntime implements AgentRuntime {
  async createSession(cwd: string): Promise<SessionSummary | null> {
    return {
      path: `/fake/${cwd}/session.jsonl`,
      sessionId: 'sess-fail',
      name: 'New chat',
      cwd,
      status: 'done',
      updatedAt: new Date().toISOString(),
    };
  }

  async prompt(): Promise<SessionSummary | null> {
    throw new Error('runtime exploded');
  }
}

test('createAgent registers an agent with state idle and emits agent_status', async () => {
  const manager = new AgentManager(new FakeRuntime(), new RunGraph(), new ProviderPolicyManager());
  const events: string[] = [];
  manager.on('agent_status', (agent) => events.push(agent.state));

  const agent = await manager.createAgent('worker', { cwd: '/repo' });

  assert.equal(agent.state, 'idle');
  assert.equal(agent.role, 'worker');
  assert.equal(agent.sessionPath, '/fake//repo/session.jsonl');
  assert.deepEqual(events, ['idle']);
  assert.deepEqual(manager.listAgents().map((a) => a.agentId), [agent.agentId]);
});

test('createAgent throws if createSession returns null', async () => {
  const manager = new AgentManager(new NullSessionRuntime(), new RunGraph(), new ProviderPolicyManager());
  await assert.rejects(() => manager.createAgent('worker', { cwd: '/repo' }), /createSession returned null/);
});

test('runTask on success completes the run and the agent', async () => {
  const runGraph = new RunGraph();
  const manager = new AgentManager(new FakeRuntime(), runGraph, new ProviderPolicyManager());
  const agent = await manager.createAgent('worker', { cwd: '/repo' });
  const resolutions: Array<{ runId: string; resolutionReason: string }> = [];
  manager.on('model_resolved', ({ runId, resolution }) => {
    resolutions.push({ runId, resolutionReason: resolution.reason });
  });

  const run = await manager.runTask(agent.agentId, 'do the thing');

  assert.equal(run.state, 'completed');
  assert.equal(run.result?.success, true);
  assert.equal(run.result?.summary, 'Hello from agent');
  assert.equal(resolutions.length, 1);
  assert.equal(resolutions[0].runId, run.runId);
  assert.match(resolutions[0].resolutionReason, /policy 'default'/);

  const updatedAgent = manager.getAgent(agent.agentId);
  assert.equal(updatedAgent?.state, 'completed');
});

test('runTask on failure rejects, marks run failed, marks agent failed, and reports failure to policy manager', async () => {
  const runGraph = new RunGraph();
  const policyManager = new ProviderPolicyManager();
  const manager = new AgentManager(new FailingFakeRuntime(), runGraph, policyManager);
  const agent = await manager.createAgent('worker', { cwd: '/repo' });

  const resolution = policyManager.resolveModel('default', 'worker');

  await assert.rejects(() => manager.runTask(agent.agentId, 'do the thing'), /runtime exploded/);

  const runs = runGraph.listRuns();
  assert.equal(runs.length, 1);
  assert.equal(runs[0].state, 'failed');
  assert.equal(runs[0].result?.success, false);
  assert.match(runs[0].result?.summary ?? '', /runtime exploded/);

  const updatedAgent = manager.getAgent(agent.agentId);
  assert.equal(updatedAgent?.state, 'failed');

  const health = policyManager.getHealth(resolution.selected.providerId, resolution.selected.modelId);
  assert.equal(health.length, 1);
  assert.equal(health[0].consecutiveFailures, 1);
});

test('runTask throws for an unknown agentId', async () => {
  const manager = new AgentManager(new FakeRuntime(), new RunGraph(), new ProviderPolicyManager());
  await assert.rejects(() => manager.runTask('does-not-exist', 'do the thing'), /not found/);
});

test('terminateAgent removes the agent from listAgents', async () => {
  const manager = new AgentManager(new FakeRuntime(), new RunGraph(), new ProviderPolicyManager());
  const agent = await manager.createAgent('worker', { cwd: '/repo' });

  manager.terminateAgent(agent.agentId);

  assert.deepEqual(manager.listAgents(), []);
  assert.equal(manager.getAgent(agent.agentId), undefined);
});

test('terminateAgent throws for an unknown agentId', () => {
  const manager = new AgentManager(new FakeRuntime(), new RunGraph(), new ProviderPolicyManager());
  assert.throws(() => manager.terminateAgent('does-not-exist'), /not found/);
});

test('runTask sets the correct parentRunId on the created run', async () => {
  const runGraph = new RunGraph();
  const manager = new AgentManager(new FakeRuntime(), runGraph, new ProviderPolicyManager());
  const agent = await manager.createAgent('worker', { cwd: '/repo' });

  const parentRun = runGraph.createRun({
    sessionId: 'parent-session',
    agentId: 'parent-agent',
    role: 'orchestrator',
    objective: 'parent objective',
    modelPolicy: 'default',
  });

  const childRun = await manager.runTask(agent.agentId, 'child objective', { parentRunId: parentRun.runId });

  assert.equal(childRun.parentRunId, parentRun.runId);
  const children = runGraph.getChildren(parentRun.runId);
  assert.equal(children.length, 1);
  assert.equal(children[0].runId, childRun.runId);
});
