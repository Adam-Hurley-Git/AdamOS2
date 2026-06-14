import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocket } from 'ws';
import { CONTROL_PLANE_PROTOCOL_VERSION } from './control-plane-protocol.js';
import { adaptRuntimeEvent } from './runtime/runtime-event-adapter.js';
import { getRuntimeTransport } from './runtime/rpc-fallbacks.js';
import {
  markSessionViewed,
  patchSessionSidecar,
  readSessionSidecar,
} from './sessions/session-sidecar.js';
import type {
  SessionSummary,
  Message,
  PiEvent,
  ServerMessage,
} from './types.js';
import type { SessionRuntimeSummary } from '../../shared/control-plane-schema.js';

function defaultSessionsDir(): string {
  const home = process.env.HOME ?? process.env.USERPROFILE ?? '';
  return path.join(home, '.pi', 'agent', 'sessions');
}

function hashMessages(messages: Message[]): string {
  return crypto.createHash('sha256').update(JSON.stringify(messages)).digest('hex');
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

interface ParsedSessionFile {
  messages: Message[];
  name: string;
  cwd: string;
  sessionId?: string;
  parentSessionPath?: string;
  lastMessage?: string;
  messageCount: number;
}

function deriveLastMessage(messages: Message[]): string | undefined {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.role !== 'user') continue;
    const textBlock = message.content.find((b) => b.type === 'text') as { type: 'text'; text: string } | undefined;
    if (textBlock?.text) {
      return textBlock.text.replace(/\s+/g, ' ').trim().slice(0, 160);
    }
  }
  return undefined;
}

export function parseSessionFile(filePath: string): ParsedSessionFile {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    return {
      messages: [],
      name: path.basename(filePath, '.jsonl'),
      cwd: '',
      messageCount: 0,
    };
  }

  const messageMap = new Map<string, Message>();
  const messageOrder: string[] = [];
  let name = '';
  let cwd = '';
  let sessionId: string | undefined;
  let parentSessionPath: string | undefined;

  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let event: PiEvent;
    try {
      event = JSON.parse(trimmed) as PiEvent;
    } catch {
      continue;
    }

    if (event.type === 'session') {
      if (typeof event.cwd === 'string') cwd = event.cwd;
      if (typeof event.id === 'string') sessionId = event.id;
      if (typeof event.parentSession === 'string') parentSessionPath = event.parentSession;
    }

    if (event.type === 'session_info') {
      if (typeof event.name === 'string') name = event.name;
    }

    if ((event.type === 'message' || event.type === 'message_update') && event.message) {
      const msg = event.message as Message;
      const msgId = msg.id ?? ((event as Record<string, unknown>).id as string | undefined);
      if (msgId) {
        if (!messageMap.has(msgId)) messageOrder.push(msgId);
        messageMap.set(msgId, { ...msg, id: msgId });
      }
    }
  }

  const messages = messageOrder.map((id) => messageMap.get(id)!).filter(Boolean);
  const lastMessage = deriveLastMessage(messages);

  if (!name) {
    name = lastMessage?.slice(0, 60) || path.basename(filePath, '.jsonl');
  }

  return {
    messages,
    name,
    cwd,
    sessionId,
    parentSessionPath,
    lastMessage,
    messageCount: messages.length,
  };
}

export class SessionManager {
  private dir: string;
  private sessions = new Map<string, SessionSummary>();
  private sessionMessages = new Map<string, Message[]>();
  private subscribers = new Map<string, Set<WebSocket>>();
  private allClients = new Set<WebSocket>();
  private watcher: fs.FSWatcher | null = null;
  private streamingMsgIds = new Map<string, Map<string, string>>();

  constructor(options?: { sessionsRootDir?: string }) {
    this.dir = options?.sessionsRootDir ?? defaultSessionsDir();
  }

  async init(): Promise<void> {
    await this.scanSessions();
    this.watchSessions();
  }

  private async scanSessions(): Promise<void> {
    let entries: string[];
    try {
      entries = await fsp.readdir(this.dir);
    } catch {
      console.warn(`[sessions] directory not found: ${this.dir}`);
      return;
    }

    for (const entry of entries) {
      const entryPath = path.join(this.dir, entry);
      let stat: fs.Stats;
      try {
        stat = await fsp.stat(entryPath);
      } catch {
        continue;
      }

      if (stat.isDirectory()) {
        let subFiles: string[];
        try {
          subFiles = await fsp.readdir(entryPath);
        } catch {
          continue;
        }
        for (const file of subFiles) {
          if (file.endsWith('.jsonl')) {
            await this.loadSession(path.join(entryPath, file));
          }
        }
      } else if (entry.endsWith('.jsonl')) {
        await this.loadSession(entryPath);
      }
    }

    console.log(`[sessions] loaded ${this.sessions.size} sessions from ${this.dir}`);
  }

  private async loadSession(filePath: string): Promise<void> {
    let stat: fs.Stats;
    try {
      stat = await fsp.stat(filePath);
    } catch {
      return;
    }

    const parsed = parseSessionFile(filePath);
    const sidecar = await readSessionSidecar(filePath, parsed.cwd || undefined);
    this.sessionMessages.set(filePath, parsed.messages);
    this.sessions.set(filePath, {
      path: filePath,
      sessionId: parsed.sessionId ?? sidecar.sessionId,
      name: parsed.name,
      cwd: parsed.cwd || sidecar.cwd || '',
      status: 'done',
      updatedAt: stat.mtime.toISOString(),
      messageCount: parsed.messageCount,
      lastMessage: parsed.lastMessage,
      parentSessionPath: parsed.parentSessionPath ?? sidecar.lineage?.parentSessionPath,
      lineage: sidecar.lineage,
      assignments: sidecar.assignments,
      activeRunCount: sidecar.orchestration?.activeRunIds?.length ?? 0,
      pinned: sidecar.ui?.pinned,
      lastViewedAt: sidecar.ui?.lastViewedAt,
    });
  }

  private watchSessions(): void {
    try {
      if (!fs.existsSync(this.dir)) return;
      
      // Track last modification times for terminal-driven changes
      const lastModified = new Map<string, number>();
      
      this.watcher = fs.watch(this.dir, { persistent: false, recursive: true }, async (_event, filename) => {
        if (!filename?.endsWith('.jsonl')) return;
        const filePath = path.join(this.dir, filename);
        
        const exists = fs.existsSync(filePath);
        const subscribers = this.subscribers.get(filePath);

        if (!exists) {
          this.sessions.delete(filePath);
          this.sessionMessages.delete(filePath);
          this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
          return;
        }
        
        // Handle changes - both webapp streaming and terminal-driven
        if (this.streamingMsgIds.has(filePath)) {
          // Webapp is streaming - just update timestamp
          const summary = this.sessions.get(filePath);
          if (summary) {
            try {
              const stat = await fsp.stat(filePath);
              summary.updatedAt = stat.mtime.toISOString();
              lastModified.set(filePath, stat.mtimeMs);
            } catch {
              // ignore
            }
          }
        } else if (subscribers && subscribers.size > 0) {
          // Session has subscribers but we're not streaming - terminal-driven change
          const currentMtime = (await fsp.stat(filePath)).mtimeMs;
          const previousMtime = lastModified.get(filePath) || 0;
          
          if (currentMtime > previousMtime) {
            console.log(`[sessions] Terminal-driven change: ${filePath}`);
            lastModified.set(filePath, currentMtime);
            await this.loadSession(filePath);
            
            // Sync updated messages to subscribers
            const messages = this.sessionMessages.get(filePath);
            if (messages) {
              for (const ws of subscribers) {
                send(ws, {
                  type: 'session_sync',
                  sessionPath: filePath,
                  messages,
                  hash: hashMessages(messages),
                  full: true,
                });
              }
            }
            this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
          }
        } else {
          // No subscribers, but file changed - update our state
          await this.loadSession(filePath);
          this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
        }
      });
      
    } catch (err) {
      console.warn('[sessions] could not watch sessions directory:', (err as Error).message);
    }
  }

  addClient(ws: WebSocket): string {
    const id = crypto.randomUUID();
    this.allClients.add(ws);
    send(ws, {
      type: 'init',
      protocolVersion: CONTROL_PLANE_PROTOCOL_VERSION,
      runtimeTransport: getRuntimeTransport(),
      sessions: this.getSessionList(),
      connectionId: id,
    });
    return id;
  }

  removeClient(ws: WebSocket): void {
    this.allClients.delete(ws);
    for (const subs of this.subscribers.values()) subs.delete(ws);
  }

  async subscribeSession(ws: WebSocket, sessionPath: string): Promise<void> {
    if (!this.subscribers.has(sessionPath)) {
      this.subscribers.set(sessionPath, new Set());
    }
    this.subscribers.get(sessionPath)!.add(ws);

    const session = this.sessions.get(sessionPath);
    if (session) {
      const sidecar = await markSessionViewed(sessionPath, session.cwd || undefined);
      session.lastViewedAt = sidecar.ui?.lastViewedAt;
    }

    let messages = this.sessionMessages.get(sessionPath);
    if (!messages) {
      if (fs.existsSync(sessionPath)) {
        const parsed = parseSessionFile(sessionPath);
        messages = parsed.messages;
        this.sessionMessages.set(sessionPath, messages);
      } else {
        messages = [];
      }
    }

    const m = messages ?? [];
    send(ws, {
      type: 'session_sync',
      sessionPath,
      messages: m,
      hash: hashMessages(m),
      full: true,
    });
  }

  private applyEvent(sessionPath: string, event: PiEvent): void {
    if ((event.type !== 'message_update' && event.type !== 'message_start') || !event.message) return;
    const messages = this.sessionMessages.get(sessionPath) ?? [];
    const incoming = event.message as Message;

    if (!incoming.id) {
      const roleIds = this.streamingMsgIds.get(sessionPath) ?? new Map<string, string>();
      incoming.id = roleIds.get(incoming.role) ?? crypto.randomUUID();
    }

    const idx = messages.findIndex((m) => m.id === incoming.id);
    if (idx >= 0) {
      messages[idx] = incoming;
    } else {
      messages.push(incoming);
    }
    this.sessionMessages.set(sessionPath, messages);
  }

  handleAgentEvent(sessionPath: string, event: PiEvent): void {
    const summary = this.sessions.get(sessionPath);

    if (event.type === 'agent_start') {
      this.streamingMsgIds.set(sessionPath, new Map());
      if (summary) {
        summary.status = 'running';
        summary.updatedAt = new Date().toISOString();
        this.broadcastAll({ type: 'session_status_change', sessionPath, status: 'running' });
      }
    }

    if ((event.type === 'message_start' || event.type === 'message_update') && event.message) {
      const msg = event.message as Message;
      const roleIds = this.streamingMsgIds.get(sessionPath) ?? new Map<string, string>();
      if (msg.id) {
        roleIds.set(msg.role, msg.id);
      } else if (event.type === 'message_start') {
        const id = crypto.randomUUID();
        msg.id = id;
        roleIds.set(msg.role, id);
      } else {
        msg.id = roleIds.get(msg.role) ?? crypto.randomUUID();
      }
      this.streamingMsgIds.set(sessionPath, roleIds);
    }

    if (event.type === 'message_start' || event.type === 'message_update') {
      this.applyEvent(sessionPath, event);
      if (summary) {
        const messages = this.sessionMessages.get(sessionPath) ?? [];
        summary.messageCount = messages.length;
        summary.updatedAt = new Date().toISOString();
        const message = event.message as Message | undefined;
        if (message?.role === 'user') {
          summary.lastMessage = deriveLastMessage(messages);
          this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
        }
      }
    }

    if (event.type === 'session_info_changed' && summary) {
      summary.name = typeof event.name === 'string' && event.name.trim() ? event.name : summary.name;
      summary.updatedAt = new Date().toISOString();
      void patchSessionSidecar(sessionPath, summary.cwd || undefined, {
        timestamps: { lastRuntimeSyncAt: new Date().toISOString() },
      });
      this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
    }

    if (event.type === 'thinking_level_changed' && summary) {
      summary.runtime = {
        ...(summary.runtime ?? {}),
        thinkingLevel: typeof event.level === 'string' ? event.level : summary.runtime?.thinkingLevel,
      };
      this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
    }

    if (event.type === 'queue_update' && summary) {
      summary.runtime = {
        ...(summary.runtime ?? {}),
        queue: {
          steeringCount: Array.isArray(event.steering) ? event.steering.length : 0,
          followUpCount: Array.isArray(event.followUp) ? event.followUp.length : 0,
        },
      };
      this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
    }

    if (event.type === 'compaction_start' && summary) {
      summary.runtime = {
        ...(summary.runtime ?? {}),
        compaction: {
          phase: 'start',
          reason: typeof event.reason === 'string' ? event.reason : summary.runtime?.compaction?.reason,
          willRetry: false,
        },
      };
      this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
    }

    if (event.type === 'compaction_end' && summary) {
      summary.runtime = {
        ...(summary.runtime ?? {}),
        compaction: {
          phase: 'end',
          reason: typeof event.reason === 'string' ? event.reason : summary.runtime?.compaction?.reason,
          willRetry: Boolean(event.willRetry),
          errorMessage: typeof event.errorMessage === 'string' ? event.errorMessage : undefined,
        },
      };
      this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
    }

    if (event.type === 'auto_retry_start' && summary) {
      summary.runtime = {
        ...(summary.runtime ?? {}),
        retry: {
          phase: 'start',
          attempt: typeof event.attempt === 'number' ? event.attempt : undefined,
          maxAttempts: typeof event.maxAttempts === 'number' ? event.maxAttempts : undefined,
        },
      };
      this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
    }

    if (event.type === 'auto_retry_end' && summary) {
      summary.runtime = {
        ...(summary.runtime ?? {}),
        retry: {
          phase: 'end',
          attempt: typeof event.attempt === 'number' ? event.attempt : summary.runtime?.retry?.attempt,
          maxAttempts: summary.runtime?.retry?.maxAttempts,
          success: typeof event.success === 'boolean' ? event.success : undefined,
          finalError: typeof event.finalError === 'string' ? event.finalError : undefined,
        },
      };
      this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
    }

    this.broadcastToSubscribers(sessionPath, { type: 'agent_event', sessionPath, event });
    const controlPlaneEvent = adaptRuntimeEvent(event);
    if (controlPlaneEvent) {
      this.broadcastToSubscribers(sessionPath, {
        type: 'control_plane_event',
        sessionPath,
        event: controlPlaneEvent,
      });
    }

    if (event.type === 'agent_end') {
      this.streamingMsgIds.delete(sessionPath);
      if (summary) {
        summary.status = 'done';
        summary.updatedAt = new Date().toISOString();
        const messages = this.sessionMessages.get(sessionPath) ?? [];
        summary.messageCount = messages.length;
        summary.lastMessage = deriveLastMessage(messages);
        void patchSessionSidecar(sessionPath, summary.cwd || undefined, {
          sessionId: summary.sessionId,
          timestamps: { lastRuntimeSyncAt: new Date().toISOString() },
        });
        this.broadcastAll({ type: 'session_status_change', sessionPath, status: 'done' });
        this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
        this.broadcastToSubscribers(sessionPath, {
          type: 'session_sync',
          sessionPath,
          messages,
          hash: hashMessages(messages),
          full: true,
        });
      }
    }
  }

  attachSession(session: SessionSummary): void {
    this.sessions.set(session.path, session);
    this.sessionMessages.set(session.path, this.sessionMessages.get(session.path) ?? []);
    void patchSessionSidecar(session.path, session.cwd || undefined, {
      sessionPath: session.path,
      sessionId: session.sessionId,
      cwd: session.cwd,
      ui: {
        pinned: session.pinned,
        lastViewedAt: session.lastViewedAt,
      },
      lineage: session.lineage,
      timestamps: {
        lastRuntimeSyncAt: new Date().toISOString(),
      },
    });
    this.broadcastAll({ type: 'session_attached', session });
    this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
  }

  getSession(sessionPath: string): SessionSummary | undefined {
    return this.sessions.get(sessionPath);
  }

  getSessionList(): SessionSummary[] {
    return [...this.sessions.values()].sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }

  updateSessionControlPlaneMetadata(
    sessionPath: string,
    metadata: Pick<SessionSummary, 'assignments' | 'activeRunCount'>,
  ): void {
    const session = this.sessions.get(sessionPath);
    if (!session) {
      return;
    }

    session.assignments = metadata.assignments ?? session.assignments;
    session.activeRunCount = metadata.activeRunCount ?? session.activeRunCount;
    this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
  }

  updateSessionRuntimeMetadata(sessionPath: string, metadata: Partial<SessionRuntimeSummary>): void {
    const session = this.sessions.get(sessionPath);
    if (!session) {
      return;
    }

    session.runtime = {
      ...(session.runtime ?? {}),
      ...metadata,
      queue: metadata.queue ?? session.runtime?.queue,
      compaction: metadata.compaction ?? session.runtime?.compaction,
      retry: metadata.retry ?? session.runtime?.retry,
    };
    this.broadcastAll({ type: 'sessions_changed', sessions: this.getSessionList() });
  }

  private broadcastToSubscribers(sessionPath: string, msg: ServerMessage): void {
    const subs = this.subscribers.get(sessionPath);
    if (!subs) return;
    for (const ws of subs) send(ws, msg);
  }

  private broadcastAll(msg: ServerMessage): void {
    for (const ws of this.allClients) send(ws, msg);
  }

  /** Broadcast a message to every connected client (used for control-plane/orchestration events). */
  broadcast(msg: ServerMessage): void {
    this.broadcastAll(msg);
  }

  /** Broadcast a message only to clients subscribed to a given session. */
  broadcastSession(sessionPath: string, msg: ServerMessage): void {
    this.broadcastToSubscribers(sessionPath, msg);
  }

  destroy(): void {
    this.watcher?.close();
  }
}
