import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import os from 'node:os';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { SessionManager } from './session-manager.js';
import { CONTROL_PLANE_PROTOCOL_VERSION } from './control-plane-protocol.js';
import { SdkRuntimeManager } from './runtime/sdk-runtime-manager.js';
import { createControlPlaneSessionServices } from './runtime/runtime-services.js';
import { RUNTIME_OWNERSHIP, getRuntimeTransport } from './runtime/rpc-fallbacks.js';
import { RunGraph } from './orchestration/run-graph.js';
import { AgentManager } from './orchestration/agent-manager.js';
import { ProviderPolicyManager } from './providers/provider-policy-manager.js';
import { OrchestrationExecutor } from './orchestration/orchestration-executor.js';
import { CatalogService } from './catalog/catalog-service.js';
import { PersonalityService } from './catalog/personality-service.js';
import { ContextPolicyService } from './catalog/context-policy-service.js';
import { AgentProfileService } from './catalog/agent-profile-service.js';
import { ExtensionBridge } from './extensions/extension-bridge.js';
import { patchSessionSidecar, readSessionSidecar } from './sessions/session-sidecar.js';
import type { BrowserCommand, PiEvent, ServerMessage } from './types.js';
import type {
  AgentInstance,
  ExtensionDialogRequest,
  ExtensionUiState,
  ProviderHealth,
  RunRecord,
} from '../../shared/control-plane-schema.js';

const PORT = Number(process.env.PORT) || 3001;
const VITE_ORIGIN = process.env.VITE_ORIGIN ?? 'http://localhost:5173';

const app = express();
app.use(cors({ origin: VITE_ORIGIN }));
app.use(express.json());

// Health check / diagnostics
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    sessions: sessions.getSessionList().length,
    protocolVersion: CONTROL_PLANE_PROTOCOL_VERSION,
    runtimeTransport: getRuntimeTransport(),
    runtimeOwnership: RUNTIME_OWNERSHIP,
  });
});

const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer });

const sessions = new SessionManager();
const extensionBridge = new ExtensionBridge();
const runtime = new SdkRuntimeManager(extensionBridge);

// Wave 1 orchestration foundation: agents, run lineage, provider routing, executor.
const runGraph = new RunGraph();
const providerPolicyManager = new ProviderPolicyManager();
// Wave 3 catalog and profiles.
const personalityService = new PersonalityService();
const contextPolicyService = new ContextPolicyService();
const agentProfileService = new AgentProfileService();
const catalogService = new CatalogService(personalityService, contextPolicyService, agentProfileService);

const agentManager = new AgentManager(runtime, runGraph, providerPolicyManager, agentProfileService, personalityService, contextPolicyService);
const orchestrationExecutor = new OrchestrationExecutor(agentManager);

await sessions.init();

extensionBridge.on('state_changed', (sessionPath: string, state: ExtensionUiState) => {
  sessions.updateSessionRuntimeMetadata(sessionPath, { extensionTitle: state.title });
  sessions.broadcastSession(sessionPath, { type: 'extension_state', sessionPath, state });
});

extensionBridge.on('request', (sessionPath: string, request: ExtensionDialogRequest) => {
  sessions.broadcastSession(sessionPath, { type: 'extension_ui_request', sessionPath, request });
});

// Broadcast a server message to every connected WebSocket client.
function broadcast(msg: ServerMessage): void {
  sessions.broadcast(msg);
}

async function syncRunSidecar(run: RunRecord): Promise<void> {
  const sessionSummary = sessions.getSession(run.sessionId);
  const cwd = sessionSummary?.cwd;
  const current = await readSessionSidecar(run.sessionId, cwd);
  const activeRunIds = new Set(current.orchestration?.activeRunIds ?? []);

  if (run.state === 'completed' || run.state === 'failed' || run.state === 'cancelled') {
    activeRunIds.delete(run.runId);
  } else {
    activeRunIds.add(run.runId);
  }

  const next = await patchSessionSidecar(run.sessionId, cwd, {
    orchestration: {
      activeRunIds: [...activeRunIds],
      lastRunId: run.runId,
    },
  });

  sessions.updateSessionControlPlaneMetadata(run.sessionId, {
    assignments: next.assignments,
    activeRunCount: next.orchestration?.activeRunIds?.length ?? 0,
  });
}

// Bridge orchestration/provider module events to all clients as control-plane events.
runGraph.on('run_created', (run: RunRecord) => {
  void syncRunSidecar(run);
  broadcast({ type: 'control_plane_event', sessionPath: run.sessionId, event: { domain: 'orchestration', kind: 'run_created', run } });
});
runGraph.on('run_updated', (run: RunRecord) => {
  void syncRunSidecar(run);
  broadcast({ type: 'control_plane_event', sessionPath: run.sessionId, event: { domain: 'orchestration', kind: 'run_updated', run } });
});
runGraph.on('run_completed', (run: RunRecord) => {
  void syncRunSidecar(run);
  broadcast({ type: 'control_plane_event', sessionPath: run.sessionId, event: { domain: 'orchestration', kind: 'run_completed', run } });
});
agentManager.on('agent_status', (agent: AgentInstance) =>
  broadcast({ type: 'control_plane_event', sessionPath: agent.sessionPath, event: { domain: 'orchestration', kind: 'agent_status', agent } }),
);
agentManager.on('model_resolved', ({ sessionPath, runId, resolution }) => {
  sessions.updateSessionRuntimeMetadata(sessionPath, {
    providerId: resolution.selected.providerId,
    modelId: resolution.selected.modelId,
    modelLabel: `${resolution.selected.providerId}/${resolution.selected.modelId}`,
    thinkingLevel: resolution.selected.thinkingLevel,
  });
  broadcast({ type: 'control_plane_event', sessionPath, event: { domain: 'provider', kind: 'model_resolved', runId, resolution } });
});
// Provider/circuit-breaker health is a global signal, not tied to a session — use '' as the
// sessionPath since there is no existing "global event" sentinel convention in the protocol.
providerPolicyManager.on('circuit_state_changed', (health: ProviderHealth) =>
  broadcast({ type: 'control_plane_event', sessionPath: '', event: { domain: 'provider', kind: 'circuit_state_changed', health } }),
);

wss.on('connection', (ws: WebSocket) => {
  const clientId = sessions.addClient(ws);
  console.log(`[ws] connected: ${clientId}`);

  ws.on('message', async (data: Buffer) => {
    let cmd: BrowserCommand;
    try {
      cmd = JSON.parse(data.toString('utf8')) as BrowserCommand;
    } catch {
      return;
    }

    try {
      await handleCommand(ws, cmd);
    } catch (err) {
      console.error(`[ws] command error (${cmd.type}):`, (err as Error).message);
      send(ws, { type: 'error', message: (err as Error).message });
    }
  });

  ws.on('close', () => {
    sessions.removeClient(ws);
    console.log(`[ws] disconnected: ${clientId}`);
  });

  ws.on('error', (err) => {
    console.error(`[ws] socket error:`, err.message);
  });
});

async function handleCommand(ws: WebSocket, cmd: BrowserCommand): Promise<void> {
  switch (cmd.type) {
    case 'subscribe_session': {
      await sessions.subscribeSession(ws, cmd.sessionPath);
      const state = extensionBridge.getState(cmd.sessionPath);
      send(ws, { type: 'extension_state', sessionPath: cmd.sessionPath, state });
      if (state.pendingRequest) {
        send(ws, { type: 'extension_ui_request', sessionPath: cmd.sessionPath, request: state.pendingRequest });
      }
      break;
    }

    case 'prompt': {
      const onEvent = (sessionPath: string, event: PiEvent) => {
        sessions.handleAgentEvent(sessionPath, event);
      };

      if (cmd.sessionPath === '__new__') {
        const attachedSession = await runtime.createSession(cmd.cwd ?? process.cwd(), onEvent);
        if (!attachedSession) {
          throw new Error('New session creation was cancelled');
        }
        sessions.attachSession(attachedSession);
        if (cmd.model || cmd.thinkingLevel) {
          sessions.updateSessionRuntimeMetadata(attachedSession.path, {
            providerId: cmd.model?.provider,
            modelId: cmd.model?.modelId,
            modelLabel: cmd.model ? `${cmd.model.provider}/${cmd.model.modelId}` : undefined,
            thinkingLevel: cmd.thinkingLevel,
          });
        }
        await sessions.subscribeSession(ws, attachedSession.path);
        await runtime.prompt(
          {
            ...cmd,
            sessionPath: attachedSession.path,
            cwd: attachedSession.cwd,
          },
          onEvent,
        );
        break;
      }

      const existingSession = sessions.getSession(cmd.sessionPath);
      if (!existingSession) {
        throw new Error(`Session not found: ${cmd.sessionPath}`);
      }

      if (cmd.model || cmd.thinkingLevel) {
        sessions.updateSessionRuntimeMetadata(existingSession.path, {
          providerId: cmd.model?.provider,
          modelId: cmd.model?.modelId,
          modelLabel: cmd.model ? `${cmd.model.provider}/${cmd.model.modelId}` : undefined,
          thinkingLevel: cmd.thinkingLevel,
        });
      }

      await runtime.prompt(
        {
          ...cmd,
          cwd: existingSession.cwd,
        },
        onEvent,
      );
      break;
    }

    case 'steer': {
      const session = sessions.getSession(cmd.sessionPath);
      if (!session) throw new Error(`Session not found: ${cmd.sessionPath}`);
      await runtime.sendSteer(cmd, session.cwd, (sessionPath, event) => {
        sessions.handleAgentEvent(sessionPath, event);
      });
      break;
    }

    case 'abort': {
      const session = sessions.getSession(cmd.sessionPath);
      if (!session) throw new Error(`Session not found: ${cmd.sessionPath}`);
      await runtime.sendAbort(cmd, session.cwd, (sessionPath, event) => {
        sessions.handleAgentEvent(sessionPath, event);
      });
      break;
    }

    case 'compact': {
      const session = sessions.getSession(cmd.sessionPath);
      if (!session) throw new Error(`Session not found: ${cmd.sessionPath}`);
      await runtime.compact(cmd, session.cwd, (sessionPath, event) => {
        sessions.handleAgentEvent(sessionPath, event);
      });
      break;
    }

    case 'follow_up': {
      const session = sessions.getSession(cmd.sessionPath);
      if (!session) throw new Error(`Session not found: ${cmd.sessionPath}`);
      await runtime.sendFollowUp(cmd, session.cwd, (sessionPath, event) => {
        sessions.handleAgentEvent(sessionPath, event);
      });
      break;
    }

    case 'fork': {
      const session = sessions.getSession(cmd.sessionPath);
      if (!session) throw new Error(`Session not found: ${cmd.sessionPath}`);
      const forkedSession = await runtime.forkSession(cmd, session.cwd, (sessionPath, event) => {
        sessions.handleAgentEvent(sessionPath, event);
      });
      sessions.attachSession(forkedSession);
      await sessions.subscribeSession(ws, forkedSession.path);
      break;
    }

    case 'new_session': {
      try {
        const newSession = await runtime.createSession(cmd.cwd, (sessionPath, event) => {
          sessions.handleAgentEvent(sessionPath, event);
        });
        if (newSession) {
          sessions.attachSession(newSession);
        }
      } catch (err) {
        console.error('[new_session] failed:', (err as Error).message);
      }
      break;
    }

    case 'get_available_models': {
      try {
        const models = await runtime.getAvailableModels(process.cwd());
        send(ws, { type: 'models_list', models });
      } catch (err) {
        console.error('[models] get_available_models failed:', (err as Error).message);
        send(ws, { type: 'models_list', models: [] });
      }
      break;
    }

    case 'set_session_name': {
      const session = sessions.getSession(cmd.sessionPath);
      if (!session) throw new Error(`Session not found: ${cmd.sessionPath}`);
      await runtime.setSessionName(cmd, session.cwd, (sessionPath, event) => {
        sessions.handleAgentEvent(sessionPath, event);
      });
      break;
    }

    case 'orchestrate': {
      // OrchestrationExecutor.execute() runs the request to completion and only
      // returns a final RunRecord, with no synchronous "handle" for in-progress
      // work. Awaiting it here would block the WS message loop for the entire
      // orchestration, so we run it fire-and-forget (for both sync and async
      // requests) and rely on the run_*/agent_status events above for progress.
      orchestrationExecutor.execute(cmd.request).catch((err) => {
        console.error('[orchestrate] execution failed:', (err as Error).message);
      });
      break;
    }

    case 'list_agents': {
      send(ws, { type: 'agents_list', agents: agentManager.listAgents() });
      break;
    }

    case 'list_runs': {
      send(ws, { type: 'runs_list', runs: runGraph.listRuns() });
      break;
    }

    case 'list_policies': {
      send(ws, { type: 'policies_list', policies: providerPolicyManager.listPolicies(), health: providerPolicyManager.getHealth() });
      break;
    }

    case 'list_catalog': {
      const cwd = cmd.cwd ?? sessions.getSessionList()[0]?.cwd ?? process.cwd();
      const services = await createControlPlaneSessionServices(cwd);
      const catalog = await catalogService.getSnapshot(services);
      send(ws, { type: 'catalog_snapshot', catalog });
      break;
    }

    case 'extension_ui_response': {
      extensionBridge.handleResponse(cmd.sessionPath, cmd.response);
      break;
    }

    case 'terminate_agent': {
      agentManager.terminateAgent(cmd.agentId);
      break;
    }

    case 'upsert_policy': {
      providerPolicyManager.registerPolicy(cmd.policy);
      broadcast({ type: 'policies_list', policies: providerPolicyManager.listPolicies(), health: providerPolicyManager.getHealth() });
      break;
    }

    case 'upsert_personality': {
      personalityService.register(cmd.personality);
      const cwd = sessions.getSessionList()[0]?.cwd ?? process.cwd();
      const services = await createControlPlaneSessionServices(cwd);
      broadcast({ type: 'catalog_snapshot', catalog: await catalogService.getSnapshot(services) });
      break;
    }

    case 'delete_personality': {
      personalityService.delete(cmd.id);
      const cwd = sessions.getSessionList()[0]?.cwd ?? process.cwd();
      const services = await createControlPlaneSessionServices(cwd);
      broadcast({ type: 'catalog_snapshot', catalog: await catalogService.getSnapshot(services) });
      break;
    }

    case 'upsert_context_policy': {
      contextPolicyService.register(cmd.contextPolicy);
      const cwd = sessions.getSessionList()[0]?.cwd ?? process.cwd();
      const services = await createControlPlaneSessionServices(cwd);
      broadcast({ type: 'catalog_snapshot', catalog: await catalogService.getSnapshot(services) });
      break;
    }

    case 'delete_context_policy': {
      contextPolicyService.delete(cmd.id);
      const cwd = sessions.getSessionList()[0]?.cwd ?? process.cwd();
      const services = await createControlPlaneSessionServices(cwd);
      broadcast({ type: 'catalog_snapshot', catalog: await catalogService.getSnapshot(services) });
      break;
    }

    case 'upsert_agent_profile': {
      agentProfileService.register(cmd.agentProfile);
      const cwd = sessions.getSessionList()[0]?.cwd ?? process.cwd();
      const services = await createControlPlaneSessionServices(cwd);
      broadcast({ type: 'catalog_snapshot', catalog: await catalogService.getSnapshot(services) });
      break;
    }

    case 'delete_agent_profile': {
      agentProfileService.delete(cmd.id);
      const cwd = sessions.getSessionList()[0]?.cwd ?? process.cwd();
      const services = await createControlPlaneSessionServices(cwd);
      broadcast({ type: 'catalog_snapshot', catalog: await catalogService.getSnapshot(services) });
      break;
    }

    case 'open_terminal_in_session': {
      const session = sessions.getSession(cmd.sessionPath);
      if (!session) {
        console.error(`[terminal] Session not found: ${cmd.sessionPath}`);
        send(ws, {
          type: 'terminal_opened',
          sessionPath: cmd.sessionPath,
          success: false,
          error: `Session not found: ${cmd.sessionPath}`,
        });
        break;
      }

      const osPlatform = process.platform;
      console.log(`[terminal] Opening terminal for session: ${session.path}, platform: ${osPlatform}, cwd: ${session.cwd}`);

      try {
        const cwd = session.cwd || process.cwd();
        const sessionId = session.sessionId || session.path.split(/[/\\]/).pop()?.replace('.jsonl', '') || 'session';
        
        // Create a temporary batch file that will open the terminal with the session
        let tempFile: string;
        let command: string;
        
        if (osPlatform === 'win32') {
          // Windows: Create a .cmd batch file
          const tempDir = path.join(os.tmpdir(), 'pi-terminal-launcher');
          await fsp.mkdir(tempDir, { recursive: true });
          tempFile = path.join(tempDir, `${sessionId}.cmd`);
          
          // Create batch file content similar to start.cmd
          command = `@echo off
title Pi Session - ${sessionId}
cd /d "${cwd}"

echo Opening Pi session...
echo Session: ${session.path}
cd /d "${cwd}"
pi --session "${session.path}"

if errorlevel 1 (
    echo.
    echo Pi exited with an error. Press any key to close.
    pause >nul
)
`;
          await fsp.writeFile(tempFile, command, 'utf8');
          
          console.log(`[terminal] Created launch script: ${tempFile}`);
          
          // Execute the batch file using cmd.exe /c start to open in new window
          const { spawn } = await import('node:child_process');
          spawn('cmd.exe', ['/c', 'start', 'cmd.exe', '/k', tempFile], {
            detached: true,
            stdio: 'ignore',
            windowsHide: false,
          }).unref();
          
        } else if (osPlatform === 'darwin') {
          // macOS: Create a .sh script and use Terminal.app
          const tempDir = path.join(os.tmpdir(), 'pi-terminal-launcher');
          await fsp.mkdir(tempDir, { recursive: true });
          tempFile = path.join(tempDir, `${sessionId}.sh`);
          
          command = `#!/bin/bash
cd "${cwd}"
pi --session "${session.path}" || echo "Pi exited with an error. Press Enter to close." && read
`;
          await fsp.writeFile(tempFile, command, 'utf8');
          await fsp.chmod(tempFile, '0755');
          
          const { spawn } = await import('node:child_process');
          spawn('osascript', ['-e', `tell application "Terminal" to do script "bash '${tempFile}'"`], {
            detached: true,
            stdio: 'ignore',
          }).unref();
          
        } else {
          // Linux: Create a .sh script and use x-terminal-emulator
          const tempDir = path.join(os.tmpdir(), 'pi-terminal-launcher');
          await fsp.mkdir(tempDir, { recursive: true });
          tempFile = path.join(tempDir, `${sessionId}.sh`);
          
          command = `#!/bin/bash
cd "${cwd}"
pi --session "${session.path}" || echo "Pi exited with an error. Press Enter to close." && read
`;
          await fsp.writeFile(tempFile, command, 'utf8');
          await fsp.chmod(tempFile, '0755');
          
          // Try to find a terminal emulator
          const { spawn } = await import('node:child_process');
          const terminals = ['x-terminal-emulator', 'gnome-terminal', 'xterm', 'konsole', 'xfce4-terminal'];
          let spawned = false;
          
          for (const term of terminals) {
            try {
              spawn(term, ['--version'], { stdio: 'pipe' }).kill();
              if (term === 'gnome-terminal' || term === 'xfce4-terminal') {
                spawn(term, ['--', 'bash', tempFile], { detached: true, stdio: 'ignore' }).unref();
              } else if (term === 'konsole') {
                spawn(term, ['-e', 'bash', tempFile], { detached: true, stdio: 'ignore' }).unref();
              } else {
                spawn(term, ['-e', 'bash', tempFile], { detached: true, stdio: 'ignore' }).unref();
              }
              spawned = true;
              break;
            } catch {
              continue;
            }
          }
          
          if (!spawned) {
            throw new Error('No supported terminal emulator found');
          }
        }

        send(ws, { type: 'terminal_opened', sessionPath: session.path, success: true });
        console.log(`[terminal] Successfully opened terminal for session: ${session.path}`);
      } catch (err) {
        console.error(`[terminal] Failed to open terminal:`, (err as Error).message);
        console.error(`[terminal] Full error:`, err);
        send(ws, {
          type: 'terminal_opened',
          sessionPath: session.path,
          success: false,
          error: (err as Error).message,
        });
      }
      break;
    }
  }
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

// WSS re-emits httpServer errors on itself, so handle it here (not on httpServer)
wss.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[server] port ${PORT} already in use — stop the other process or set PORT=xxxx`);
    process.exit(1);
  }
  console.error('[server] wss error:', err.message);
});

httpServer.listen(PORT, () => {
  console.log(`[server] http://localhost:${PORT}`);
  console.log(`[server] ws://localhost:${PORT}`);
  console.log(`[server] CORS origin: ${VITE_ORIGIN}`);
});

// Graceful shutdown
function shutdown() {
  console.log('\n[server] shutting down...');
  sessions.destroy();
  void runtime.dispose();
  wss.close();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 3_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
