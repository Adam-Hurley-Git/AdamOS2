import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fsp from 'node:fs/promises';
import { SessionManager, parseSessionFile } from '../session-manager.js';
import type { Message } from '../types.js';

function userMessage(id: string, text: string): Message {
  return {
    id,
    role: 'user',
    content: [{ type: 'text', text }],
  };
}

test('parseSessionFile derives session metadata and last message', async () => {
  const root = await fsp.mkdtemp(path.join(os.tmpdir(), 'pi-session-parse-'));
  const sessionPath = path.join(root, 'example.jsonl');
  await fsp.writeFile(
    sessionPath,
    [
      JSON.stringify({ type: 'session', id: 'abc', cwd: 'C:/work/demo', parentSession: 'parent.jsonl' }),
      JSON.stringify({ type: 'session_info', name: 'Demo session' }),
      JSON.stringify({ type: 'message', message: userMessage('u1', 'Hello from the session parser test') }),
      '',
    ].join('\n'),
    'utf8',
  );

  const parsed = parseSessionFile(sessionPath);
  assert.equal(parsed.sessionId, 'abc');
  assert.equal(parsed.cwd, 'C:/work/demo');
  assert.equal(parsed.name, 'Demo session');
  assert.equal(parsed.parentSessionPath, 'parent.jsonl');
  assert.equal(parsed.messageCount, 1);
  assert.match(parsed.lastMessage ?? '', /session parser test/);
});

test('SessionManager tracks streaming updates in memory', async () => {
  const sessionsRootDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'pi-session-manager-'));
  const projectDir = path.join(sessionsRootDir, 'project');
  await fsp.mkdir(projectDir, { recursive: true });

  const sessionPath = path.join(projectDir, 'streaming.jsonl');
  await fsp.writeFile(
    sessionPath,
    [JSON.stringify({ type: 'session', id: 'stream-1', cwd: projectDir }), ''].join('\n'),
    'utf8',
  );

  const manager = new SessionManager({ sessionsRootDir });
  await manager.init();

  const initial = manager.getSession(sessionPath);
  assert.ok(initial);
  assert.equal(initial?.status, 'done');

  manager.handleAgentEvent(sessionPath, { type: 'agent_start' });
  manager.handleAgentEvent(sessionPath, {
    type: 'message_start',
    message: userMessage('u1', 'Draft a control plane migration plan'),
  });
  manager.handleAgentEvent(sessionPath, { type: 'agent_end' });

  const updated = manager.getSession(sessionPath);
  assert.ok(updated);
  assert.equal(updated?.status, 'done');
  assert.equal(updated?.messageCount, 1);
  assert.match(updated?.lastMessage ?? '', /control plane migration plan/);

  manager.destroy();
});

test('SessionManager updates control-plane metadata on a loaded session', async () => {
  const sessionsRootDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'pi-session-summary-'));
  const projectDir = path.join(sessionsRootDir, 'project');
  await fsp.mkdir(projectDir, { recursive: true });

  const sessionPath = path.join(projectDir, 'summary.jsonl');
  await fsp.writeFile(
    sessionPath,
    [JSON.stringify({ type: 'session', id: 'summary-1', cwd: projectDir }), ''].join('\n'),
    'utf8',
  );

  const manager = new SessionManager({ sessionsRootDir });
  await manager.init();

  manager.updateSessionControlPlaneMetadata(sessionPath, {
    assignments: { modelWorkflowPolicyId: 'default', personalityId: 'reviewer' },
    activeRunCount: 2,
  });

  const updated = manager.getSession(sessionPath);
  assert.equal(updated?.assignments?.modelWorkflowPolicyId, 'default');
  assert.equal(updated?.assignments?.personalityId, 'reviewer');
  assert.equal(updated?.activeRunCount, 2);

  manager.destroy();
});

test('SessionManager derives runtime summary metadata from live events', async () => {
  const sessionsRootDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'pi-session-runtime-'));
  const projectDir = path.join(sessionsRootDir, 'project');
  await fsp.mkdir(projectDir, { recursive: true });

  const sessionPath = path.join(projectDir, 'runtime.jsonl');
  await fsp.writeFile(
    sessionPath,
    [JSON.stringify({ type: 'session', id: 'runtime-1', cwd: projectDir }), ''].join('\n'),
    'utf8',
  );

  const manager = new SessionManager({ sessionsRootDir });
  await manager.init();

  manager.updateSessionRuntimeMetadata(sessionPath, {
    providerId: 'openai-codex',
    modelId: 'gpt-5.4',
    modelLabel: 'openai-codex/gpt-5.4',
  });
  manager.handleAgentEvent(sessionPath, { type: 'thinking_level_changed', level: 'high' });
  manager.handleAgentEvent(sessionPath, {
    type: 'queue_update',
    steering: ['a'],
    followUp: ['b', 'c'],
  });
  manager.handleAgentEvent(sessionPath, { type: 'compaction_start', reason: 'manual' });
  manager.handleAgentEvent(sessionPath, { type: 'auto_retry_start', attempt: 2, maxAttempts: 4 });

  const updated = manager.getSession(sessionPath);
  assert.equal(updated?.runtime?.modelLabel, 'openai-codex/gpt-5.4');
  assert.equal(updated?.runtime?.thinkingLevel, 'high');
  assert.equal(updated?.runtime?.queue?.steeringCount, 1);
  assert.equal(updated?.runtime?.queue?.followUpCount, 2);
  assert.equal(updated?.runtime?.compaction?.phase, 'start');
  assert.equal(updated?.runtime?.retry?.attempt, 2);
  assert.equal(updated?.runtime?.retry?.maxAttempts, 4);

  manager.destroy();
});
