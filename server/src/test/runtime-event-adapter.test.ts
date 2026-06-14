import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptRuntimeEvent } from '../runtime/runtime-event-adapter.js';

test('adaptRuntimeEvent maps queue and tool lifecycle events into control-plane events', () => {
  const queue = adaptRuntimeEvent({ type: 'queue_update', steering: ['a'], followUp: ['b'] });
  assert.deepEqual(queue, {
    domain: 'runtime',
    kind: 'queue',
    steering: ['a'],
    followUp: ['b'],
  });

  const toolStart = adaptRuntimeEvent({
    type: 'tool_execution_start',
    toolCallId: 'call-1',
    toolName: 'bash',
    args: { command: 'pwd' },
  });
  assert.deepEqual(toolStart, {
    domain: 'runtime',
    kind: 'tool',
    phase: 'start',
    toolCallId: 'call-1',
    toolName: 'bash',
    args: { command: 'pwd' },
  });
});

test('adaptRuntimeEvent maps compaction and retry terminal events', () => {
  const compaction = adaptRuntimeEvent({
    type: 'compaction_end',
    reason: 'threshold',
    aborted: false,
    willRetry: true,
    result: { summary: 'done' },
  });
  assert.deepEqual(compaction, {
    domain: 'runtime',
    kind: 'compaction',
    phase: 'end',
    reason: 'threshold',
    aborted: false,
    willRetry: true,
    result: { summary: 'done' },
    errorMessage: undefined,
  });

  const retry = adaptRuntimeEvent({
    type: 'auto_retry_end',
    attempt: 2,
    success: false,
    finalError: 'rate limited',
  });
  assert.deepEqual(retry, {
    domain: 'runtime',
    kind: 'retry',
    phase: 'end',
    attempt: 2,
    success: false,
    finalError: 'rate limited',
  });
});
