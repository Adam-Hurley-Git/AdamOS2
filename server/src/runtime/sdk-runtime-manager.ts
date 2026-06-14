import {
  createAgentSessionRuntime,
  SessionManager as PiSessionManager,
  type AgentSession,
  type AgentSessionEvent,
  type AgentSessionRuntime,
} from '@earendil-works/pi-coding-agent';
import { createControlPlaneRuntimeFactory, createControlPlaneSessionServices, getControlPlaneAgentDir } from './runtime-services.js';
import type { ModelSelection, PiEvent, SessionSummary } from '../types.js';
import { ExtensionBridge } from '../extensions/extension-bridge.js';

interface PromptRequest {
  sessionPath: string;
  message: string;
  cwd?: string;
  model?: ModelSelection;
  thinkingLevel?: string;
  systemPrompt?: string;
}

interface SessionCommandRequest {
  sessionPath: string;
}

interface SessionMessageCommandRequest extends SessionCommandRequest {
  message: string;
}

interface SessionNameCommandRequest extends SessionCommandRequest {
  name: string;
}

interface RuntimeRecord {
  runtime: AgentSessionRuntime;
  unsubscribe?: () => void;
  lastSessionPath?: string;
}

export class SdkRuntimeManager {
  private runtimes = new Map<string, RuntimeRecord>();

  constructor(private readonly extensionBridge = new ExtensionBridge()) {}

  async prompt(request: PromptRequest, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<SessionSummary | null> {
    const cwd = request.cwd ?? process.cwd();

    if (request.sessionPath === '__new__') {
      const { record, attachedSession } = await this.ensureRuntimeForNewSession(cwd, onEvent);
      await this.applyTurnSettings(record.runtime, request.model, request.thinkingLevel);
      await record.runtime.session.prompt(request.message);
      return attachedSession;
    }

    const record = await this.ensureRuntimeForExistingSession(cwd, request.sessionPath, onEvent);
    await this.applyTurnSettings(record.runtime, request.model, request.thinkingLevel);
    await record.runtime.session.prompt(request.message);
    return null;
  }

  async createSession(cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<SessionSummary | null> {
    const { attachedSession } = await this.ensureRuntimeForNewSession(cwd, onEvent);
    return attachedSession;
  }

  async compact(request: SessionCommandRequest, cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<void> {
    const record = await this.ensureRuntimeForExistingSession(cwd, request.sessionPath, onEvent);
    await record.runtime.session.compact();
  }

  async sendSteer(request: SessionMessageCommandRequest, cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<void> {
    const record = await this.ensureRuntimeForExistingSession(cwd, request.sessionPath, onEvent);
    await record.runtime.session.steer(request.message);
  }

  async sendAbort(request: SessionCommandRequest, cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<void> {
    const record = await this.ensureRuntimeForExistingSession(cwd, request.sessionPath, onEvent);
    await record.runtime.session.abort();
  }

  async sendFollowUp(request: SessionMessageCommandRequest, cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<void> {
    const record = await this.ensureRuntimeForExistingSession(cwd, request.sessionPath, onEvent);
    await record.runtime.session.followUp(request.message);
  }

  async setSessionName(request: SessionNameCommandRequest, cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<void> {
    const record = await this.ensureRuntimeForExistingSession(cwd, request.sessionPath, onEvent);
    record.runtime.session.setSessionName(request.name);
  }

  async forkSession(request: SessionCommandRequest, cwd: string, onEvent: (sessionPath: string, event: PiEvent) => void): Promise<SessionSummary> {
    const record = await this.ensureRuntimeForExistingSession(cwd, request.sessionPath, onEvent);
    const leafId = record.runtime.session.sessionManager.getLeafId();
    if (!leafId) {
      throw new Error(`Cannot fork session without a leaf entry: ${request.sessionPath}`);
    }
    const result = await record.runtime.fork(leafId);
    if (result.cancelled) {
      throw new Error(`Session fork cancelled: ${request.sessionPath}`);
    }
    return this.toSessionSummary(record.runtime.session, cwd, 'done', {
      parentSessionPath: request.sessionPath,
      lineage: {
        parentSessionPath: request.sessionPath,
        forkedFromSessionPath: request.sessionPath,
      },
    });
  }

  async getAvailableModels(cwd = process.cwd()): Promise<Array<Record<string, unknown>>> {
    const services = await createControlPlaneSessionServices(cwd);
    return services.modelRegistry.getAvailable().map((model) => ({
      id: model.id,
      name: model.name,
      provider: model.provider,
    }));
  }

  async dispose(): Promise<void> {
    for (const [cwd, record] of this.runtimes) {
      record.unsubscribe?.();
      await record.runtime.dispose();
      this.runtimes.delete(cwd);
    }
  }

  private async ensureRuntimeForExistingSession(
    cwd: string,
    sessionPath: string,
    onEvent: (sessionPath: string, event: PiEvent) => void,
  ): Promise<RuntimeRecord> {
    const existing = this.runtimes.get(cwd);
    if (existing) {
      await this.ensureSession(existing, sessionPath, cwd);
      await this.bindRuntimeSession(existing, existing.runtime.session, onEvent);
      return existing;
    }

    return this.createRuntime(cwd, PiSessionManager.open(sessionPath, undefined, cwd), onEvent);
  }

  private async ensureRuntimeForNewSession(
    cwd: string,
    onEvent: (sessionPath: string, event: PiEvent) => void,
  ): Promise<{ record: RuntimeRecord; attachedSession: SessionSummary }> {
    const existing = this.runtimes.get(cwd);
    if (existing) {
      const result = await existing.runtime.newSession();
      if (result.cancelled) {
        throw new Error('New session creation was cancelled');
      }
      await this.bindRuntimeSession(existing, existing.runtime.session, onEvent);
      return {
        record: existing,
        attachedSession: this.toSessionSummary(existing.runtime.session, cwd, 'done'),
      };
    }

    const record = await this.createRuntime(cwd, PiSessionManager.create(cwd), onEvent);
    return {
      record,
      attachedSession: this.toSessionSummary(record.runtime.session, cwd, 'done'),
    };
  }

  private async createRuntime(
    cwd: string,
    sessionManager: PiSessionManager,
    onEvent: (sessionPath: string, event: PiEvent) => void,
  ): Promise<RuntimeRecord> {
    const runtime = await createAgentSessionRuntime(createControlPlaneRuntimeFactory(), {
      cwd,
      agentDir: getControlPlaneAgentDir(),
      sessionManager,
    });

    const record: RuntimeRecord = { runtime, lastSessionPath: runtime.session.sessionFile };
    runtime.setRebindSession(async (session) => {
      await this.bindRuntimeSession(record, session, onEvent);
    });

    await this.bindRuntimeSession(record, runtime.session, onEvent);
    this.runtimes.set(cwd, record);
    return record;
  }

  private async bindRuntimeSession(
    record: RuntimeRecord,
    session: AgentSession,
    onEvent: (sessionPath: string, event: PiEvent) => void,
  ): Promise<void> {
    record.unsubscribe?.();
    record.lastSessionPath = session.sessionFile ?? record.lastSessionPath;
    await session.bindExtensions(
      record.lastSessionPath
        ? {
            uiContext: this.extensionBridge.createUiContext(record.lastSessionPath),
            mode: 'rpc',
          }
        : { mode: 'rpc' },
    );
    record.unsubscribe = session.subscribe((event: AgentSessionEvent) => {
      const sessionPath = session.sessionFile ?? record.lastSessionPath;
      if (!sessionPath) return;
      record.lastSessionPath = sessionPath;
      onEvent(sessionPath, event as unknown as PiEvent);
    });
  }

  private async ensureSession(record: RuntimeRecord, sessionPath: string, cwd: string): Promise<void> {
    if (record.runtime.session.sessionFile === sessionPath) return;
    const result = await record.runtime.switchSession(sessionPath, { cwdOverride: cwd });
    if (result.cancelled) {
      throw new Error(`Session switch cancelled: ${sessionPath}`);
    }
  }

  private async applyTurnSettings(runtime: AgentSessionRuntime, model?: ModelSelection, thinkingLevel?: string): Promise<void> {
    if (model) {
      const resolved = runtime.services.modelRegistry.find(model.provider, model.modelId);
      if (!resolved) {
        throw new Error(`Model not found: ${model.provider}/${model.modelId}`);
      }
      await runtime.session.setModel(resolved);
    }

    if (thinkingLevel) {
      runtime.session.setThinkingLevel(thinkingLevel as Parameters<AgentSession['setThinkingLevel']>[0]);
    }
  }

  private toSessionSummary(
    session: AgentSession,
    cwd: string,
    status: SessionSummary['status'],
    overrides?: Partial<SessionSummary>,
  ): SessionSummary {
    if (!session.sessionFile) {
      throw new Error('Session file is unavailable for the active runtime session');
    }

    return {
      path: session.sessionFile,
      sessionId: session.sessionManager.getSessionId(),
      name: session.sessionManager.getSessionName() ?? 'New chat',
      cwd,
      status,
      updatedAt: new Date().toISOString(),
      parentSessionPath: undefined,
      ...overrides,
    };
  }
}
