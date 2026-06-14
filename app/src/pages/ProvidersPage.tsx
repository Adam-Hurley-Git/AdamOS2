import { ProviderPanel } from "@/features/providers/ProviderPanel";

export function ProvidersPage() {
  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Providers & Models</h1>
          <p className="text-muted-foreground mt-1">
            Manage provider connections, model inventory, and routing policies.
          </p>
        </div>
        <ProviderPanel />
      </div>
    </div>
  );
}
