import { ChatLayout } from "@/ui-extract/ChatLayout";
import { ThreadView } from "@/ui-extract/ThreadView";
import { ControlPlanePanel } from "@/features/control-plane/ControlPlanePanel";
import { usePiStore } from "@/store/piStore";
import { useExtensionStore } from "@/store/extensionStore";
import { wsAdapter } from "@/lib/wsAdapter";
import type { Runtime, McpServer } from "@/ui-extract/types";
import type { Suggestion } from "@/ui-extract/ThreadWelcome";

const BASE_RUNTIME: Runtime = {
  id: "pi-local",
  name: "Pi Control Plane",
  capabilities: ["bash", "file-ops", "web-search", "mcp", "orchestration", "provider-routing"],
};

const MCP_SERVERS: McpServer[] = [];

const SUGGESTIONS: Suggestion[] = [
  {
    title: "Explain this codebase",
    description: "High-level overview of architecture and data flow",
    prompt:
      "Give me a high-level overview of this project — architecture, key files, and how data flows through the system.",
  },
  {
    title: "Find and fix bugs",
    description: "Scan recent changes for logic errors",
    prompt: "Look through the recent changes and identify any potential bugs or logic errors.",
  },
  {
    title: "Write tests",
    description: "Add unit tests focusing on edge cases",
    prompt: "Add unit tests for the core business logic. Focus on edge cases and error paths.",
  },
  {
    title: "Improve performance",
    description: "Profile hot paths and suggest optimisations",
    prompt:
      "Profile the hot paths and suggest concrete optimisations. Show before/after estimates.",
  },
];

export function ChatPage() {
  const sessions = usePiStore((s) => s.sessions);
  const activeSessionPath = usePiStore((s) => s.activeSessionPath);
  const messages = usePiStore((s) => s.messages);
  const isStreaming = usePiStore((s) => s.isStreaming);
  const models = usePiStore((s) => s.models);
  const selectedModel = usePiStore((s) => s.selectedModel);
  const runtimeTransport = usePiStore((s) => s.runtimeTransport);
  const protocolVersion = usePiStore((s) => s.protocolVersion);
  const setSelectedModel = usePiStore((s) => s.setSelectedModel);
  const activeExtensionState = useExtensionStore((s) =>
    activeSessionPath ? s.sessionStates[activeSessionPath] : undefined,
  );
  const setEditorText = useExtensionStore((s) => s.setEditorText);

  const activeRuntime: Runtime = {
    ...BASE_RUNTIME,
    description:
      runtimeTransport === "sdk_runtime"
        ? `Pi coding agent running locally via the SDK runtime (protocol v${protocolVersion ?? "?"}). Has full filesystem access, bash execution, and MCP/tool integrations.`
        : "Pi coding agent running locally. Has full filesystem access, bash execution, and MCP/tool integrations.",
  };

  const activeSession = sessions.find((s) => s.path === activeSessionPath) ?? null;

  function handleNewSession() {
    const cwd = sessions[0]?.cwd || ".";
    wsAdapter.newSession(cwd);
  }

  function handleModelChange(key: string) {
    setSelectedModel(models.find((m) => m.key === key) ?? null);
  }

  return (
    <ChatLayout
      onNewSession={handleNewSession}
      threadPanel={
        <ThreadView
          messages={messages}
          isStreaming={isStreaming}
          stats={null}
          models={models}
          selectedModel={selectedModel?.key ?? ""}
          draftValue={activeExtensionState?.editorText ?? ""}
          onDraftValueChange={(value) => {
            if (activeSessionPath) {
              setEditorText(activeSessionPath, value);
            }
          }}
          onModelChange={handleModelChange}
          suggestions={SUGGESTIONS}
          onSend={(msg) => {
            if (activeSessionPath) {
              wsAdapter.sendPrompt(activeSessionPath, msg);
            } else {
              const cwd = sessions[0]?.cwd || ".";
              wsAdapter.promptNewSession(cwd, msg);
            }
          }}
          onAbort={() => {
            if (activeSessionPath) wsAdapter.sendAbort(activeSessionPath);
          }}
        />
      }
      infoPanel={
        <ControlPlanePanel
          runtime={activeRuntime}
          session={activeSession}
          protocolVersion={protocolVersion}
          runtimeTransport={runtimeTransport}
          workspacePath={activeSession?.cwd ?? ""}
          mcpServers={MCP_SERVERS}
        />
      }
    />
  );
}
