import test from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionBridge } from '../extensions/extension-bridge.js';

test('ExtensionBridge surfaces dialog requests and resolves responses', async () => {
  const bridge = new ExtensionBridge();
  const ui = bridge.createUiContext('/tmp/session.jsonl');

  let requestId = '';
  bridge.on('request', (_sessionPath: string, request) => {
    requestId = request.id;
  });

  const selection = ui.select('Pick a color', ['Red', 'Green']);
  const pending = bridge.getState('/tmp/session.jsonl').pendingRequest;

  assert.ok(pending);
  assert.equal(pending?.method, 'select');
  assert.equal(requestId, pending?.id);

  bridge.handleResponse('/tmp/session.jsonl', { id: requestId, value: 'Green' });

  assert.equal(await selection, 'Green');
  assert.equal(bridge.getState('/tmp/session.jsonl').pendingRequest, undefined);
});

test('ExtensionBridge stores browser-safe UI state and records unsupported actions once', () => {
  const bridge = new ExtensionBridge();
  const ui = bridge.createUiContext('/tmp/session.jsonl');

  ui.setTitle('Planner');
  ui.setStatus('queue', '3 pending');
  ui.setWidget('plan', ['step 1', 'step 2'], { placement: 'belowEditor' });
  ui.setEditorText('Draft next step');
  ui.notify('Ready', 'info');
  ui.onTerminalInput(() => undefined);
  ui.onTerminalInput(() => undefined);

  const state = bridge.getState('/tmp/session.jsonl');

  assert.equal(state.title, 'Planner');
  assert.equal(state.statuses.queue, '3 pending');
  assert.equal(state.widgets[0]?.placement, 'belowEditor');
  assert.deepEqual(state.widgets[0]?.lines, ['step 1', 'step 2']);
  assert.equal(state.editorText, 'Draft next step');
  assert.equal(state.notifications[0]?.level, 'warning');
  assert.equal(state.notifications.some((entry) => entry.message === 'Ready'), true);
  assert.equal(state.unsupportedActions.length, 1);
});
