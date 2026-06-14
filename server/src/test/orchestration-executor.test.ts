import test from 'node:test';
import assert from 'node:assert/strict';
import { AgentManager, type AgentRuntime } from '../orchestration/agent-manager.js';
import { RunGraph } from '../orchestration/run-graph.js';
import { ProviderPolicyManager } from '../providers/provider-policy-manager.js';
import { OrchestrationExecutor } from '../orchestration/orchestration-executor.js';
import type { PiEvent, SessionSummary, ModelSelection } from '../types.js';

class FakeRuntime implements AgentRuntime {
  private counter = 0;

  async createSession(cwd: string, _onEvent: (sessionPath: string, event: PiEvent) => void): Promise<SessionSummary | null> {
    this.counter += 1;
    return {
      path: `/fake/${cwd}/session-${this.counter}.jsonl`,
      sessionId: `sess-${this.counter}`,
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
    if (request.message.includes('FAIL')) {
      throw new Error('runtime exploded');
    }
    onEvent(request.sessionPath, { type: 'agent_start' });
    onEvent(request.sessionPath, {
      type: 'message_start',
      message: { id: 'm1', role: 'assistant', content: [{ type: 'text', text: `done:${request.message}`, status: 'done' }] },
    });
    onEvent(request.sessionPath, { type: 'agent_end' });
    return null;
  }
}

function buildExecutor() {
  const runGraph = new RunGraph();
  const policyManager = new ProviderPolicyManager();
  const agentManager = new AgentManager(new FakeRuntime(), runGraph, policyManager);
  const executor = new OrchestrationExecutor(agentManager);
  return { runGraph, agentManager, executor };
}

test('single task node completes and returns the run record', async () => {
  const { executor } = buildExecutor();

  const run = await executor.execute({
    root: { kind: 'task', agent: 'worker', task: 'do X' },
    cwd: '/tmp',
  });

  assert.equal(run.state, 'completed');
  assert.equal(run.result?.success, true);
  assert.equal(run.result?.summary, 'done:do X');
});

test('chain hands evidence from step 1 to step 2 via {previous}', async () => {
  const { executor } = buildExecutor();

  const run = await executor.execute({
    root: {
      kind: 'chain',
      steps: [
        { kind: 'task', agent: 'worker', task: 'do X' },
        { kind: 'task', agent: 'worker', task: 'use {previous}' },
      ],
    },
    cwd: '/tmp',
  });

  // step 1 summary is 'done:do X'; step 2's objective should embed it.
  assert.equal(run.state, 'completed');
  assert.equal(run.result?.summary, 'done:use done:do X');
  assert.equal(run.parentRunId !== undefined, true);
});

test('parallel fan-out + fan-in concatenates evidence from both branches', async () => {
  const { executor } = buildExecutor();

  const run = await executor.execute({
    root: {
      kind: 'chain',
      steps: [
        {
          kind: 'parallel',
          branches: [
            { kind: 'task', agent: 'worker-a', task: 'branch A' },
            { kind: 'task', agent: 'worker-b', task: 'branch B' },
          ],
        },
        { kind: 'task', agent: 'final', task: 'combine {previous}' },
      ],
    },
    cwd: '/tmp',
  });

  assert.equal(run.state, 'completed');
  assert.ok(run.result?.summary.includes('done:branch A'));
  assert.ok(run.result?.summary.includes('done:branch B'));
  assert.equal(run.result?.summary, 'done:combine done:branch A\n\ndone:branch B');
});

test('role reuse: two chain steps with the same role share one agent', async () => {
  const { executor, agentManager } = buildExecutor();

  await executor.execute({
    root: {
      kind: 'chain',
      steps: [
        { kind: 'task', agent: 'worker', task: 'step one' },
        { kind: 'task', agent: 'worker', task: 'step two {previous}' },
      ],
    },
    cwd: '/tmp',
  });

  const workerAgents = agentManager.listAgents().filter((a) => a.role === 'worker');
  assert.equal(workerAgents.length, 1);
});

test('failure in a chain step propagates and marks the run failed', async () => {
  const { executor, runGraph } = buildExecutor();

  await assert.rejects(
    () =>
      executor.execute({
        root: {
          kind: 'chain',
          steps: [
            { kind: 'task', agent: 'worker', task: 'FAIL this step' },
            { kind: 'task', agent: 'worker', task: 'never reached' },
          ],
        },
        cwd: '/tmp',
      }),
    /runtime exploded/,
  );

  const runs = runGraph.listRuns();
  assert.equal(runs.length, 1);
  assert.equal(runs[0].state, 'failed');
  assert.match(runs[0].result?.summary ?? '', /runtime exploded/);
});

test('empty chain and parallel nodes reject with descriptive errors', async () => {
  const { executor: executor1 } = buildExecutor();
  const { executor: executor2 } = buildExecutor();

  await assert.rejects(
    () => executor1.execute({ root: { kind: 'chain', steps: [] }, cwd: '/tmp' }),
    /empty chain/,
  );

  await assert.rejects(
    () => executor2.execute({ root: { kind: 'parallel', branches: [] }, cwd: '/tmp' }),
    /empty parallel/,
  );
});
