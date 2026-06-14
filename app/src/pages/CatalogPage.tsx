import { CatalogPanel } from "@/features/catalog/CatalogPanel";
import { usePiStore } from "@/store/piStore";

export function CatalogPage() {
  const sessions = usePiStore((s) => s.sessions);
  const activeSessionPath = usePiStore((s) => s.activeSessionPath);
  const activeSession = sessions.find((s) => s.path === activeSessionPath);
  const workspacePath = activeSession?.cwd ?? "";

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Resource Catalog</h1>
          <p className="text-muted-foreground mt-1">
            Discover and manage skills, prompt templates, extensions, and personalities.
          </p>
        </div>
        <CatalogPanel workspacePath={workspacePath} />
      </div>
    </div>
  );
}
