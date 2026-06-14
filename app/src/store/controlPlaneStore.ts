import { create } from 'zustand'
import type { ControlPlaneEvent } from '../../../shared/control-plane-schema.ts'

interface ToolExecutionState {
  toolCallId: string
  toolName: string
  phase: 'start' | 'update' | 'end'
  args?: Record<string, unknown>
  partialResult?: Record<string, unknown> | null
  result?: Record<string, unknown> | null
  isError?: boolean
}

interface ControlPlaneStore {
  queue: {
    steering: string[]
    followUp: string[]
  }
  activityPhase: 'idle' | 'agent_start' | 'agent_end' | 'turn_start' | 'turn_end'
  toolExecutions: Record<string, ToolExecutionState>
  compaction: {
    phase: 'idle' | 'start' | 'end'
    reason?: string
    aborted?: boolean
    willRetry?: boolean
    errorMessage?: string
  }
  retry: {
    phase: 'idle' | 'start' | 'end'
    attempt?: number
    maxAttempts?: number
    delayMs?: number
    errorMessage?: string
    success?: boolean
    finalError?: string
  }
  applyEvent: (event: ControlPlaneEvent) => void
  reset: () => void
}

const initialState = {
  queue: { steering: [], followUp: [] },
  activityPhase: 'idle' as const,
  toolExecutions: {},
  compaction: { phase: 'idle' as const },
  retry: { phase: 'idle' as const },
}

export const useControlPlaneStore = create<ControlPlaneStore>((set) => ({
  ...initialState,
  applyEvent: (event) =>
    set((state) => {
      if (event.domain !== 'runtime') return state

      switch (event.kind) {
        case 'activity':
          return { activityPhase: event.phase }
        case 'queue':
          return { queue: { steering: event.steering, followUp: event.followUp } }
        case 'tool':
          return {
            toolExecutions: {
              ...state.toolExecutions,
              [event.toolCallId]: {
                toolCallId: event.toolCallId,
                toolName: event.toolName,
                phase: event.phase,
                args: event.args,
                partialResult: event.partialResult,
                result: event.result,
                isError: event.isError,
              },
            },
          }
        case 'compaction':
          return {
            compaction: {
              phase: event.phase,
              reason: event.reason,
              aborted: event.aborted,
              willRetry: event.willRetry,
              errorMessage: event.errorMessage,
            },
          }
        case 'retry':
          return {
            retry: {
              phase: event.phase,
              attempt: event.attempt,
              maxAttempts: event.maxAttempts,
              delayMs: event.delayMs,
              errorMessage: event.errorMessage,
              success: event.success,
              finalError: event.finalError,
            },
          }
      }
    }),
  reset: () => set(initialState),
}))
