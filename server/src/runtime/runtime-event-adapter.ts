import type { ControlPlaneEvent } from '../../../shared/control-plane-schema.js';
import type { PiEvent } from '../types.js';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

export function adaptRuntimeEvent(event: PiEvent): ControlPlaneEvent | null {
  switch (event.type) {
    case 'agent_start':
      return { domain: 'runtime', kind: 'activity', phase: 'agent_start' };
    case 'agent_end':
      return { domain: 'runtime', kind: 'activity', phase: 'agent_end' };
    case 'turn_start':
      return { domain: 'runtime', kind: 'activity', phase: 'turn_start' };
    case 'turn_end':
      return { domain: 'runtime', kind: 'activity', phase: 'turn_end' };
    case 'queue_update':
      return {
        domain: 'runtime',
        kind: 'queue',
        steering: Array.isArray(event.steering) ? (event.steering as string[]) : [],
        followUp: Array.isArray(event.followUp) ? (event.followUp as string[]) : [],
      };
    case 'tool_execution_start':
      return {
        domain: 'runtime',
        kind: 'tool',
        phase: 'start',
        toolCallId: typeof event.toolCallId === 'string' ? event.toolCallId : '',
        toolName: typeof event.toolName === 'string' ? event.toolName : 'unknown',
        args: asRecord(event.args) ?? {},
      };
    case 'tool_execution_update':
      return {
        domain: 'runtime',
        kind: 'tool',
        phase: 'update',
        toolCallId: typeof event.toolCallId === 'string' ? event.toolCallId : '',
        toolName: typeof event.toolName === 'string' ? event.toolName : 'unknown',
        args: asRecord(event.args) ?? {},
        partialResult: asRecord(event.partialResult),
      };
    case 'tool_execution_end':
      return {
        domain: 'runtime',
        kind: 'tool',
        phase: 'end',
        toolCallId: typeof event.toolCallId === 'string' ? event.toolCallId : '',
        toolName: typeof event.toolName === 'string' ? event.toolName : 'unknown',
        result: asRecord(event.result),
        isError: Boolean(event.isError),
      };
    case 'compaction_start':
      return {
        domain: 'runtime',
        kind: 'compaction',
        phase: 'start',
        reason: typeof event.reason === 'string' ? event.reason : undefined,
      };
    case 'compaction_end':
      return {
        domain: 'runtime',
        kind: 'compaction',
        phase: 'end',
        reason: typeof event.reason === 'string' ? event.reason : undefined,
        result: asRecord(event.result),
        aborted: Boolean(event.aborted),
        willRetry: Boolean(event.willRetry),
        errorMessage: typeof event.errorMessage === 'string' ? event.errorMessage : undefined,
      };
    case 'auto_retry_start':
      return {
        domain: 'runtime',
        kind: 'retry',
        phase: 'start',
        attempt: typeof event.attempt === 'number' ? event.attempt : undefined,
        maxAttempts: typeof event.maxAttempts === 'number' ? event.maxAttempts : undefined,
        delayMs: typeof event.delayMs === 'number' ? event.delayMs : undefined,
        errorMessage: typeof event.errorMessage === 'string' ? event.errorMessage : undefined,
      };
    case 'auto_retry_end':
      return {
        domain: 'runtime',
        kind: 'retry',
        phase: 'end',
        attempt: typeof event.attempt === 'number' ? event.attempt : undefined,
        success: typeof event.success === 'boolean' ? event.success : undefined,
        finalError: typeof event.finalError === 'string' ? event.finalError : undefined,
      };
    default:
      return null;
  }
}
