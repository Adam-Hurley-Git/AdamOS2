import { usePiStore } from '../store/piStore'
import { useControlPlaneStore } from '../store/controlPlaneStore'
import { useOrchestrationStore } from '../store/orchestrationStore'
import { useProviderStore } from '../store/providerStore'
import { useCatalogStore } from '../store/catalogStore'
import { useExtensionStore } from '../store/extensionStore'
import type { BrowserCommand, ServerMessage, SessionSummary } from '../../../shared/control-plane-schema.ts'
import type { PiSession, Message, Model } from '../ui-extract/types'

type SessionRecord = SessionSummary

function toSession(s: SessionRecord): PiSession {
  return {
    path: s.path,
    name: s.name,
    cwd: s.cwd,
    status: s.status,
    updatedAt: s.updatedAt,
    lastMessage: s.lastMessage,
    messageCount: s.messageCount,
    assignments: s.assignments,
    runtime: s.runtime,
    activeRunCount: s.activeRunCount,
    pinned: s.pinned,
    parentSessionPath: s.parentSessionPath,
    sessionId: s.sessionId,
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toModel(raw: any): Model {
  if (typeof raw === 'string') {
    const slash = raw.indexOf('/')
    if (slash !== -1) {
      return { key: raw, id: raw, provider: raw.slice(0, slash), name: raw.slice(slash + 1) }
    }
    return { key: raw, id: raw, provider: 'unknown', name: raw }
  }
  const id = raw.id ?? raw.modelId ?? ''
  const provider = raw.provider ?? 'unknown'
  const name = raw.name ?? id
  return { key: `${provider}/${id}`, id, provider, name }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeMessage(raw: any, stableId?: string): Message | null {
  if (!raw || typeof raw !== 'object') return null
  const id = raw.id ?? stableId ?? crypto.randomUUID()
  const role = raw.role as string

  if (role === 'user') {
    let text = ''
    if (typeof raw.content === 'string') {
      text = raw.content
    } else if (Array.isArray(raw.content)) {
      text = raw.content
        .filter((b: { type: string }) => b.type === 'text')
        .map((b: { text: string }) => b.text)
        .join('\n')
    }
    return { id, role: 'user', content: text, timestamp: raw.timestamp ?? Date.now() }
  }

  if (role === 'assistant') {
    const isDone = !!raw.stopReason
    const content = Array.isArray(raw.content)
      ? raw.content.map((block: Record<string, unknown>, idx: number) => {
          if (block.type === 'toolCall') {
            // Pi protocol §2.4: toolCall blocks don't carry a status field.
            // Derive it from result/error presence and whether the message is done.
            const hasResult = block.result != null
            const hasError = block.error != null
            const derivedStatus = block.status ?? (hasError ? 'error' : hasResult || isDone ? 'complete' : 'running')
            return {
              ...block,
              id: block.id ?? (block as Record<string, unknown>).toolCallId ?? `${id}-tc-${idx}`,
              name: block.name ?? block.toolName ?? 'unknown',
              arguments: block.arguments ?? block.args ?? {},
              status: derivedStatus,
            }
          }
          return block
        })
      : []
    return {
      id,
      role: 'assistant',
      content,
      model: raw.model,
      provider: raw.provider,
      usage: raw.usage
        ? {
            inputTokens: raw.usage.input ?? raw.usage.inputTokens,
            outputTokens: raw.usage.output ?? raw.usage.outputTokens,
            totalTokens: raw.usage.totalTokens,
            cost: raw.usage.cost?.total,
          }
        : undefined,
      stopReason: raw.stopReason,
      isStreaming: !raw.stopReason,
    }
  }

  if (role === 'toolResult') {
    const text = Array.isArray(raw.content)
      ? raw.content.map((b: { text?: string }) => b.text ?? '').join('\n')
      : typeof raw.content === 'string'
        ? raw.content
        : ''
    return {
      id,
      role: 'toolResult',
      toolCallId: raw.toolCallId ?? '',
      toolName: raw.toolName ?? '',
      content: text,
      isError: raw.isError ?? false,
    }
  }

  return null
}

function normalizeMessages(rawMessages: unknown[]): Message[] {
  return rawMessages.map((m) => normalizeMessage(m)).filter((m): m is Message => m !== null)
}

function shallowContentEqual(a: Message, b: Message): boolean {
  if (a.role !== b.role) return false
  if (a.role === 'user' && b.role === 'user') return a.content === b.content
  if (a.role === 'assistant' && b.role === 'assistant') {
    if (a.content.length !== b.content.length) return false
    if (a.stopReason !== b.stopReason) return false
    if (a.isStreaming !== b.isStreaming) return false
    for (let i = 0; i < a.content.length; i++) {
      const ab = a.content[i]
      const bb = b.content[i]
      if (ab.type !== bb.type) return false
      if (ab.type === 'text' && bb.type === 'text' && ab.text !== bb.text) return false
      if (ab.type === 'thinking' && bb.type === 'thinking' && ab.thinking !== bb.thinking) return false
    }
    return true
  }
  return false
}

class WsAdapter {
  private ws: WebSocket | null = null
  private reconnectDelay = 500
  private readonly maxDelay = 10_000
  private destroyed = false
  private subscribedSessionPath: string | null = null
  // Track streaming message IDs per role so message_update reuses the same ID
  private streamingMsgIds = new Map<string, string>()
  // Track the optimistic user message ID so we can replace it when the server echo arrives
  private optimisticUserId: string | null = null
  // Track whether we're currently streaming to avoid duplicate user messages
  private isStreamingSession = false
  // rAF-based batching for streaming updates (per PIpane §3.5)
  private pendingUpsert: Message | null = null
  private rafHandle: number | null = null

  constructor() {
    this.connect()
  }

  private connect() {
    if (this.destroyed) return
    usePiStore.getState().setConnectionStatus('connecting')

    const ws = new WebSocket('ws://localhost:3001')
    this.ws = ws

    ws.onopen = () => {
      this.reconnectDelay = 500
      usePiStore.getState().setConnectionStatus('connected')
      this.rawSend({ type: 'get_available_models' })
      this.requestControlPlaneState()
      if (this.subscribedSessionPath) {
        this.rawSend({ type: 'subscribe_session', sessionPath: this.subscribedSessionPath })
      }
    }

    ws.onclose = () => {
      this.ws = null
      usePiStore.getState().setConnectionStatus('disconnected')
      this.scheduleReconnect()
    }

    ws.onerror = () => {
      // onclose fires after onerror — reconnect is handled there
    }

    ws.onmessage = (event: MessageEvent) => {
      try {
        this.handleMessage(JSON.parse(event.data as string) as ServerMessage)
      } catch {
        // ignore malformed frames
      }
    }
  }

  private scheduleReconnect() {
    if (this.destroyed) return
    setTimeout(() => this.connect(), this.reconnectDelay)
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxDelay)
  }

  // Coalesce rapid streaming updates into one React render per frame
  private scheduleUpsert(message: Message): void {
    this.pendingUpsert = message
    if (this.rafHandle == null) {
      this.rafHandle = requestAnimationFrame(() => {
        this.rafHandle = null
        const msg = this.pendingUpsert
        this.pendingUpsert = null
        if (msg) usePiStore.getState().upsertMessage(msg)
      })
    }
  }

  // Flush any pending batched update immediately (e.g. at agent_end)
  private flushUpsert(): void {
    if (this.rafHandle != null) {
      cancelAnimationFrame(this.rafHandle)
      this.rafHandle = null
    }
    if (this.pendingUpsert) {
      usePiStore.getState().upsertMessage(this.pendingUpsert)
      this.pendingUpsert = null
    }
  }

  private handleMessage(msg: ServerMessage) {
    const store = usePiStore.getState()

    switch (msg.type) {
      case 'init':
        store.setProtocolState(msg.protocolVersion, msg.runtimeTransport)
        store.setSessions((msg.sessions ?? []).map(toSession))
        break

      case 'session_sync': {
        if (msg.sessionPath === store.activeSessionPath) {
          this.flushUpsert()
          const incoming = normalizeMessages((msg.messages as unknown[]) ?? [])
          // Merge with existing messages to preserve object references for
          // unchanged messages, avoiding full re-render + animation re-trigger.
          const existing = store.messages
          const existingById = new Map(existing.map((m) => [m.id, m]))
          let changed = incoming.length !== existing.length
          const merged = incoming.map((newMsg) => {
            const old = existingById.get(newMsg.id)
            if (old && shallowContentEqual(old, newMsg)) return old
            changed = true
            return newMsg
          })
          if (changed) store.setMessages(merged)
          // Only clear streaming if we're not in the middle of a turn
          if (!this.isStreamingSession) store.setIsStreaming(false)
        }
        break
      }

      case 'session_status_change': {
        const path = msg.sessionPath
        const status = msg.status
        store.setSessions(store.sessions.map((s) => (s.path === path ? { ...s, status } : s)))
        break
      }

      case 'session_attached': {
        const session = toSession(msg.session)
        const already = store.sessions.some((s) => s.path === session.path)
        store.setSessions(already ? store.sessions : [session, ...store.sessions])
        store.setActiveSession(session.path)
        useControlPlaneStore.getState().reset()
        break
      }

      case 'sessions_changed':
        store.setSessions((msg.sessions ?? []).map(toSession))
        break

      case 'models_list': {
        const models = (msg.models ?? []).map(toModel)
        store.setModels(models)
        if (!store.selectedModel && models.length > 0) {
          store.setSelectedModel(models[0])
        }
        break
      }

      case 'agent_event': {
        const event = msg.event ?? {}
        if (event.type === 'agent_start') {
          this.isStreamingSession = true
          store.setIsStreaming(true)
          this.streamingMsgIds.clear()
        } else if (event.type === 'agent_end') {
          this.flushUpsert()
          this.isStreamingSession = false
          store.setIsStreaming(false)
          this.streamingMsgIds.clear()
        } else if (
          (event.type === 'message_update' || event.type === 'message_start') &&
          msg.sessionPath === store.activeSessionPath
        ) {
          const rawMsg = event.message as Record<string, unknown> | undefined
          const role = rawMsg?.role as string ?? 'assistant'

          // Issue 1 fix: if Pi echoes back the user message during streaming,
          // replace the optimistic one instead of creating a duplicate.
          if (role === 'user' && this.optimisticUserId && this.isStreamingSession) {
            const stableId = this.optimisticUserId
            this.optimisticUserId = null
            const normalized = normalizeMessage(event.message, stableId)
            if (normalized) {
              // Direct upsert to replace the optimistic message immediately
              usePiStore.getState().upsertMessage(normalized)
            }
            break
          }

          // Skip user messages during streaming if we already have an optimistic one
          // (they'll be replaced when the server echo arrives)
          if (role === 'user' && this.optimisticUserId && this.isStreamingSession) {
            break
          }

          // Assign stable IDs — server already does this, but safety net
          let stableId = rawMsg?.id as string | undefined
          if (!stableId) {
            if (event.type === 'message_start') {
              stableId = crypto.randomUUID()
              this.streamingMsgIds.set(role, stableId)
            } else {
              stableId = this.streamingMsgIds.get(role)
            }
          } else {
            this.streamingMsgIds.set(role, stableId)
          }
          const normalized = normalizeMessage(event.message, stableId)
          if (normalized) this.scheduleUpsert(normalized)
        }
        break
      }

      case 'control_plane_event': {
        useControlPlaneStore.getState().applyEvent(msg.event)
        useOrchestrationStore.getState().applyEvent(msg.event)
        useProviderStore.getState().applyEvent(msg.event)
        break
      }

      case 'agents_list':
        useOrchestrationStore.getState().setAgents(msg.agents)
        break

      case 'runs_list':
        useOrchestrationStore.getState().setRuns(msg.runs)
        break

      case 'policies_list':
        useProviderStore.getState().setSnapshot(msg.policies, msg.health)
        break

      case 'catalog_snapshot':
        useCatalogStore.getState().setSnapshot(msg.catalog)
        break

      case 'extension_state':
        useExtensionStore.getState().setState(msg.sessionPath, msg.state)
        break

      case 'extension_ui_request':
        useExtensionStore.getState().setPendingRequest(msg.sessionPath, msg.request)
        break

      case 'terminal_opened':
        console.log('[wsAdapter] terminal opened:', msg.sessionPath, msg.success ? 'success' : msg.error)
        if (!msg.success) {
          console.error('[wsAdapter] failed to open terminal:', msg.error)
        }
        break

      case 'error':
        console.error('[wsAdapter] server error:', msg.message)
        break
    }
  }

  private rawSend(data: BrowserCommand) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }

  sendPrompt(sessionPath: string, message: string): void {
    const { selectedModel, selectedThinkingLevel, upsertMessage } = usePiStore.getState()

    // Optimistic user message — tracked so we can replace it when the server echo arrives
    const optimisticId = crypto.randomUUID()
    this.optimisticUserId = optimisticId
    upsertMessage({
      id: optimisticId,
      role: 'user',
      content: message,
      timestamp: Date.now(),
    } as import('../ui-extract/types').Message)

    this.rawSend({
      type: 'prompt',
      sessionPath,
      message,
      ...(selectedModel
        ? { model: { provider: selectedModel.provider, modelId: selectedModel.id } }
        : {}),
      ...(selectedThinkingLevel !== 'off' ? { thinkingLevel: selectedThinkingLevel } : {}),
    })
  }

  sendSteer(sessionPath: string, message: string): void {
    this.rawSend({ type: 'steer', sessionPath, message })
  }

  sendAbort(sessionPath: string): void {
    this.rawSend({ type: 'abort', sessionPath })
  }

  sendFollowUp(sessionPath: string, message: string): void {
    this.rawSend({ type: 'follow_up', sessionPath, message })
  }

  newSession(cwd: string): void {
    this.rawSend({ type: 'new_session', cwd })
  }

  // Issue 6: Combined new-session + first prompt in one round trip
  // Per Pi protocol §5.3, uses sessionPath: "__new__"
  promptNewSession(cwd: string, message: string): void {
    const { selectedModel, selectedThinkingLevel, upsertMessage } = usePiStore.getState()

    const optimisticId = crypto.randomUUID()
    this.optimisticUserId = optimisticId
    upsertMessage({
      id: optimisticId,
      role: 'user',
      content: message,
      timestamp: Date.now(),
    } as import('../ui-extract/types').Message)

    this.rawSend({
      type: 'prompt',
      sessionPath: '__new__',
      cwd,
      message,
      ...(selectedModel
        ? { model: { provider: selectedModel.provider, modelId: selectedModel.id } }
        : {}),
      ...(selectedThinkingLevel !== 'off' ? { thinkingLevel: selectedThinkingLevel } : {}),
    })
  }

  subscribeSession(sessionPath: string): void {
    this.subscribedSessionPath = sessionPath
    useControlPlaneStore.getState().reset()
    this.rawSend({ type: 'subscribe_session', sessionPath })
  }

  requestModels(): void {
    this.rawSend({ type: 'get_available_models' })
  }

  requestControlPlaneState(): void {
    this.rawSend({ type: 'list_agents' })
    this.rawSend({ type: 'list_runs' })
    this.rawSend({ type: 'list_policies' })
    this.rawSend({ type: 'list_catalog' })
  }

  requestCatalog(cwd?: string): void {
    this.rawSend({ type: 'list_catalog', cwd })
  }

  sendExtensionUiResponse(
    sessionPath: string,
    response: Extract<BrowserCommand, { type: 'extension_ui_response' }>['response'],
  ): void {
    this.rawSend({ type: 'extension_ui_response', sessionPath, response })
  }

  launchOrchestration(request: Extract<BrowserCommand, { type: 'orchestrate' }>['request']): void {
    this.rawSend({ type: 'orchestrate', request })
  }

  terminateAgent(agentId: string): void {
    this.rawSend({ type: 'terminate_agent', agentId })
  }

  setSessionName(sessionPath: string, name: string): void {
    this.rawSend({ type: 'set_session_name', sessionPath, name })
  }

  upsertPolicy(policy: import('../../../shared/control-plane-schema.ts').ModelWorkflowPolicy) {
    this.rawSend({ type: "upsert_policy", policy });
  }

  upsertPersonality(personality: import('../../../shared/control-plane-schema.ts').PersonalityRecord) {
    this.rawSend({ type: "upsert_personality", personality });
  }

  deletePersonality(id: string) {
    this.rawSend({ type: "delete_personality", id });
  }

  upsertContextPolicy(contextPolicy: import('../../../shared/control-plane-schema.ts').ContextPolicyRecord) {
    this.rawSend({ type: "upsert_context_policy", contextPolicy });
  }

  deleteContextPolicy(id: string) {
    this.rawSend({ type: "delete_context_policy", id });
  }

  upsertAgentProfile(agentProfile: import('../../../shared/control-plane-schema.ts').AgentProfileRecord) {
    this.rawSend({ type: "upsert_agent_profile", agentProfile });
  }

  deleteAgentProfile(id: string) {
    this.rawSend({ type: "delete_agent_profile", id });
  }

  answerDecision(runId: string, decisionId: string, answer: string): void {
    this.rawSend({ type: 'answer_decision', runId, decisionId, answer });
  }

  assignSession(sessionPath: string, assignments: import('../../../shared/control-plane-schema.ts').SessionAssignmentSummary): void {
    this.rawSend({ type: 'assign_session', sessionPath, assignments });
  }

  openTerminalInSession(sessionPath: string): void {
    this.rawSend({ type: 'open_terminal_in_session', sessionPath });
  }

  openTerminalInSession(sessionPath: string): void {
    console.log('[wsAdapter] Opening terminal for session:', sessionPath);
    console.log('[wsAdapter] WebSocket state:', this.ws?.readyState === WebSocket.OPEN ? 'OPEN' : 'NOT OPEN');
    
    if (this.ws?.readyState !== WebSocket.OPEN) {
      console.error('[wsAdapter] Cannot send terminal command - WebSocket not connected');
      return;
    }
    
    try {
      this.rawSend({ type: 'open_terminal_in_session', sessionPath });
      console.log('[wsAdapter] Sent open_terminal_in_session command');
    } catch (err) {
      console.error('[wsAdapter] Failed to send terminal command:', err);
    }
  }

  destroy() {
    this.destroyed = true
    if (this.rafHandle != null) cancelAnimationFrame(this.rafHandle)
    this.ws?.close()
  }
}

export const wsAdapter = new WsAdapter()
