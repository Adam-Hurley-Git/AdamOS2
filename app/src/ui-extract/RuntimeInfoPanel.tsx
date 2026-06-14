import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "./lib/utils";
import type { Runtime, McpServer, PiSession } from "./types";

export type ToolMode = "read-only" | "full";

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-muted-foreground mb-1.5 text-[10px] font-semibold uppercase tracking-widest">
      {children}
    </p>
  );
}

export interface RuntimeInfoPanelProps {
  runtime?: Runtime | null;
  session?: PiSession | null;
  protocolVersion?: number | null;
  runtimeTransport?: string | null;
  workspacePath?: string;
  toolMode?: ToolMode;
  onWorkspacePathChange?: (path: string) => void;
  onToolModeChange?: (mode: ToolMode) => void;
  mcpServers?: McpServer[];
  /** Show Pi-specific controls (workspace path + tool mode) */
  showPiControls?: boolean;
  className?: string;
}

export function RuntimeInfoPanel({
  runtime,
  session,
  protocolVersion,
  runtimeTransport,
  workspacePath = "",
  toolMode = "full",
  onWorkspacePathChange,
  onToolModeChange,
  mcpServers = [],
  showPiControls = false,
  className,
}: RuntimeInfoPanelProps) {
  const visibleMcp = mcpServers.filter((s) => s.status !== "disconnected");

  return (
    <div className={cn("flex h-full flex-col gap-5 overflow-y-auto px-3 py-3 text-sm", className)}>
      {/* Runtime description */}
      <section>
        <SectionLabel>Runtime</SectionLabel>
        <p className="text-muted-foreground text-xs leading-5">
          {runtime?.description ?? "Choose a runtime to begin."}
        </p>
      </section>

      {/* Capabilities */}
      {(runtime?.capabilities?.length ?? 0) > 0 ? (
        <section>
          <SectionLabel>Capabilities</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {runtime!.capabilities!.map((cap) => (
              <Badge key={cap} variant="outline" className="h-5 rounded-full px-2 text-xs">
                {cap}
              </Badge>
            ))}
          </div>
        </section>
      ) : null}

      {session ? (
        <section>
          <SectionLabel>Active session</SectionLabel>
          <div className="space-y-1 text-xs text-muted-foreground">
            {session.sessionId ? <p>Session ID: <span className="text-foreground">{session.sessionId}</span></p> : null}
            <p>Status: <span className="text-foreground">{session.status}</span></p>
            {session.messageCount != null ? <p>Messages: <span className="text-foreground">{session.messageCount}</span></p> : null}
            {session.parentSessionPath ? <p>Forked from: <span className="text-foreground">{session.parentSessionPath.split(/[/\\]/).pop()}</span></p> : null}
          </div>
        </section>
      ) : null}

      {(protocolVersion != null || runtimeTransport) ? (
        <section>
          <SectionLabel>Protocol</SectionLabel>
          <div className="space-y-1 text-xs text-muted-foreground">
            {protocolVersion != null ? <p>Version: <span className="text-foreground">{protocolVersion}</span></p> : null}
            {runtimeTransport ? <p>Transport: <span className="text-foreground">{runtimeTransport}</span></p> : null}
          </div>
        </section>
      ) : null}

      {/* Pi-specific controls */}
      {showPiControls ? (
        <>
          {/* Tool mode toggle */}
          <section>
            <SectionLabel>Tool mode</SectionLabel>
            <div className="flex gap-1">
              {(["read-only", "full"] as ToolMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onToolModeChange?.(mode)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs capitalize transition-colors",
                    toolMode === mode
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:bg-accent",
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </section>

          {/* Workspace path */}
          <section>
            <Label className="mb-1 block text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Workspace path
            </Label>
            <Input
              value={workspacePath}
              onChange={(e) => onWorkspacePathChange?.(e.target.value)}
              placeholder="/path/to/project"
              className="h-8 rounded-lg text-xs"
            />
          </section>
        </>
      ) : null}

      {/* MCP servers */}
      {visibleMcp.length > 0 ? (
        <section>
          <SectionLabel>MCP servers</SectionLabel>
          <div className="flex flex-col gap-1.5">
            {visibleMcp.map((server) => (
              <div
                key={server.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-2.5 py-1.5"
              >
                <span className="truncate text-xs font-medium">{server.name}</span>
                <Badge variant="secondary" className="h-5 shrink-0 rounded-full px-2 text-xs">
                  {server.status ?? "connected"}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
