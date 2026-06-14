import { OrchestrationPanel } from "@/features/orchestration/OrchestrationPanel";
import { usePiStore } from "@/store/piStore";

export function OrchestrationPage() {
  const sessions = usePiStore((s) => s.sessions);
  const activeSessionPath = usePiStore((s) => s.activeSessionPath);
  const activeSession = sessions.find((s) => s.path === activeSessionPath);
  const workspacePath = activeSession?.cwd ?? "";

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Orchestration</h1>
          <p className="text-muted-foreground mt-1">
            Manage agents, view run graphs, and launch tasks across multiple providers.
          </p>
        </div>
        <OrchestrationPanel workspacePath={workspacePath} />
      </div>
    </div>
  );
}
