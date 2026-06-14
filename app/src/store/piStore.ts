import { create } from 'zustand'
import type { ControlPlaneProtocolVersion, RuntimeTransport } from '../../../shared/control-plane-schema.ts'
import type { PiSession, Message, Model, ConnectionStatus } from '../ui-extract/types'

interface PiStore {
  connectionStatus: ConnectionStatus
  protocolVersion: ControlPlaneProtocolVersion | null
  runtimeTransport: RuntimeTransport | null
  sessions: PiSession[]
  activeSessionPath: string | null
  messages: Message[]
  isStreaming: boolean
  models: Model[]
  selectedModel: Model | null
  selectedThinkingLevel: string

  setConnectionStatus: (status: ConnectionStatus) => void
  setProtocolState: (protocolVersion: ControlPlaneProtocolVersion, runtimeTransport: RuntimeTransport) => void
  setSessions: (sessions: PiSession[]) => void
  setActiveSession: (path: string | null) => void
  setMessages: (messages: Message[]) => void
  setIsStreaming: (streaming: boolean) => void
  setModels: (models: Model[]) => void
  upsertMessage: (message: Message) => void
  setSelectedModel: (model: Model | null) => void
  setSelectedThinkingLevel: (level: string) => void
}

export const usePiStore = create<PiStore>((set) => ({
  connectionStatus: 'disconnected',
  protocolVersion: null,
  runtimeTransport: null,
  sessions: [],
  activeSessionPath: null,
  messages: [],
  isStreaming: false,
  models: [],
  selectedModel: null,
  selectedThinkingLevel: 'off',

  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setProtocolState: (protocolVersion, runtimeTransport) => set({ protocolVersion, runtimeTransport }),
  setSessions: (sessions) => set({ sessions }),
  setActiveSession: (activeSessionPath) => set({ activeSessionPath, messages: [] }),
  setMessages: (messages) => set({ messages }),
  setIsStreaming: (isStreaming) => set({ isStreaming }),
  setModels: (models) => set({ models }),
  upsertMessage: (message) =>
    set((state) => {
      const idx = state.messages.findIndex((m) => m.id === message.id)
      if (idx >= 0) {
        const updated = [...state.messages]
        updated[idx] = message
        return { messages: updated }
      }
      return { messages: [...state.messages, message] }
    }),
  setSelectedModel: (selectedModel) => set({ selectedModel }),
  setSelectedThinkingLevel: (selectedThinkingLevel) => set({ selectedThinkingLevel }),
}))
