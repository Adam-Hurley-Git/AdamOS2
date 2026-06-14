import test from 'node:test';
import assert from 'node:assert/strict';
import { RunGraph } from '../orchestration/run-graph.js';

function baseInput(overrides: Partial<Parameters<RunGraph['createRun']>[0]> = {}) {
  return {
    sessionId: 'session-1',
    agentId: 'agent-1',
    role: 'worker',
    objective: 'do the thing',
    modelPolicy: 'default',
    ...overrides,
  };
}

test('createRun generates an id, sets queued state and created timestamp, and emits run_created', () => {
  const graph = new RunGraph();
  const events: string[] = [];
  graph.on('run_created', () => events.push('run_created'));

  const run = graph.createRun(baseInput());

  assert.ok(run.runId);
  assert.equal(run.state, 'queued');
  assert.ok(run.timestamps.created > 0);
  assert.equal(run.timestamps.started, undefined);
  assert.deepEqual(events, ['run_created']);
});

test('parent/child lineage works and rejects non-existent parents', () => {
  const graph = new RunGraph();
  const parent = graph.createRun(baseInput({ objective: 'parent' }));
  const child = graph.createRun(baseInput({ objective: 'child', parentRunId: parent.runId }));

  const children = graph.getChildren(parent.runId);
  assert.equal(children.length, 1);
  assert.equal(children[0].runId, child.runId);

  const roots = graph.getRoots();
  assert.equal(roots.length, 1);
  assert.equal(roots[0].runId, parent.runId);

  assert.throws(() => graph.createRun(baseInput({ parentRunId: 'does-not-exist' })), /parent run/i);
});

test('getDescendants returns the full multi-level subtree', () => {
  const graph = new RunGraph();
  const root = graph.createRun(baseInput({ objective: 'root' }));
  const child = graph.createRun(baseInput({ objective: 'child', parentRunId: root.runId }));
  const grandchild = graph.createRun(baseInput({ objective: 'grandchild', parentRunId: child.runId }));
  const otherRoot = graph.createRun(baseInput({ objective: 'other-root' }));

  const descendants = graph.getDescendants(root.runId).map((r) => r.runId);
  assert.deepEqual(new Set(descendants), new Set([child.runId, grandchild.runId]));
  assert.ok(!descendants.includes(root.runId));
  assert.ok(!descendants.includes(otherRoot.runId));
});

test('valid transition sequence queued -> active -> completed sets timestamps, result, and emits events in order', () => {
  const graph = new RunGraph();
  const run = graph.createRun(baseInput());

  const eventLog: string[] = [];
  graph.on('run_updated', () => eventLog.push('run_updated'));
  graph.on('run_completed', () => eventLog.push('run_completed'));

  const active = graph.transition(run.runId, 'active');
  assert.equal(active.state, 'active');
  assert.ok(active.timestamps.started! > 0);

  const result = { summary: 'done', success: true };
  const completed = graph.transition(run.runId, 'completed', { result });
  assert.equal(completed.state, 'completed');
  assert.ok(completed.timestamps.ended! > 0);
  assert.deepEqual(completed.result, result);

  assert.deepEqual(eventLog, ['run_updated', 'run_updated', 'run_completed']);
});

test('invalid transitions throw', () => {
  const graph = new RunGraph();
  const run = graph.createRun(baseInput());

  assert.throws(() => graph.transition(run.runId, 'waiting_for_input'), /invalid transition/i);

  graph.transition(run.runId, 'active');
  graph.transition(run.runId, 'completed', { result: { summary: 'done', success: true } });

  assert.throws(() => graph.transition(run.runId, 'active'), /invalid transition/i);
  assert.throws(() => graph.transition('missing-run-id', 'active'), /not found/i);
});

test('addDecision transitions active run to waiting_for_input and resolveDecision removes it without changing state', () => {
  const graph = new RunGraph();
  const run = graph.createRun(baseInput());
  graph.transition(run.runId, 'active');

  const decision = graph.addDecision(run.runId, { prompt: 'Continue?', options: ['yes', 'no'] });
  const afterAdd = graph.getRun(run.runId)!;
  assert.equal(afterAdd.state, 'waiting_for_input');
  assert.equal(afterAdd.decisions?.length, 1);
  assert.equal(afterAdd.decisions?.[0].id, decision.id);

  const afterResolve = graph.resolveDecision(run.runId, decision.id);
  assert.equal(afterResolve.state, 'waiting_for_input');
  assert.equal(afterResolve.decisions?.length, 0);
});

test('updateRun with a state field delegates to transition and applies side effects', () => {
  const graph = new RunGraph();
  const run = graph.createRun(baseInput());

  const updated = graph.updateRun(run.runId, { state: 'active' });
  assert.equal(updated.state, 'active');
  assert.ok(updated.timestamps.started! > 0);

  assert.throws(() => graph.updateRun(run.runId, { state: 'queued' }), /invalid transition/i);
});
