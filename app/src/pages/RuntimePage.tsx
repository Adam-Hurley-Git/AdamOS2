import { RuntimeInspector } from "@/features/runtime/RuntimeInspector";
import { usePiStore } from "@/store/piStore";
import type { Runtime, McpServer } from "@/ui-extract/types";

const BASE_RUNTIME: Runtime = {
  id: "pi-local",
  name: "Pi Control Plane",
  capabilities: ["bash", "file-ops", "web-search", "mcp", "orchestration", "provider-routing"],
};

const MCP_SERVERS: McpServer[] = [];

export function RuntimePage() {
  const sessions = usePiStore((s) => s.sessions);
  const activeSessionPath = usePiStore((s) => s.activeSessionPath);
  const protocolVersion = usePiStore((s) => s.protocolVersion);
  const runtimeTransport = usePiStore((s) => s.runtimeTransport);

  const activeSession = sessions.find((s) => s.path === activeSessionPath) ?? null;

  const activeRuntime: Runtime = {
    ...BASE_RUNTIME,
    description:
      runtimeTransport === "sdk_runtime"
        ? `Pi coding agent running locally via the SDK runtime (protocol v${protocolVersion ?? "?"}). Has full filesystem access, bash execution, and MCP/tool integrations.`
        : "Pi coding agent running locally. Has full filesystem access, bash execution, and MCP/tool integrations.",
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Runtime Inspector</h1>
          <p className="text-muted-foreground mt-1">
            View low-level active session and system runtime state.
          </p>
        </div>
        <RuntimeInspector
          runtime={activeRuntime}
          session={activeSession}
          protocolVersion={protocolVersion}
          runtimeTransport={runtimeTransport}
          workspacePath={activeSession?.cwd ?? ""}
          mcpServers={MCP_SERVERS}
        />
      </div>
    </div>
  );
}
