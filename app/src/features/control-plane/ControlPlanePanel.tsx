import { useState } from "react";
import { Bot, Layers3, LibraryBig, Network } from "lucide-react";
import { RuntimeInspector } from "@/features/runtime/RuntimeInspector";
import { OrchestrationPanel } from "@/features/orchestration/OrchestrationPanel";
import { ProviderPanel } from "@/features/providers/ProviderPanel";
import { CatalogPanel } from "@/features/catalog/CatalogPanel";
import type { McpServer, PiSession, Runtime } from "@/ui-extract/types";

type PanelTab = "runtime" | "orchestration" | "providers" | "catalog";

interface ControlPlanePanelProps {
  runtime: Runtime;
  session: PiSession | null;
  protocolVersion: number | null;
  runtimeTransport: string | null;
  workspacePath: string;
  mcpServers: McpServer[];
}

export function ControlPlanePanel(props: ControlPlanePanelProps) {
  const [tab, setTab] = useState<PanelTab>("runtime");

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-border/70 bg-background/90 px-3 py-3">
        <p className="text-sm font-semibold">Control plane</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Runtime truth, orchestration state, and provider routing in one place.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {([
            { value: "runtime", label: "Runtime", icon: Bot },
            { value: "orchestration", label: "Runs", icon: Layers3 },
            { value: "providers", label: "Providers", icon: Network },
            { value: "catalog", label: "Catalog", icon: LibraryBig },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setTab(item.value)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border/70 bg-background text-muted-foreground hover:border-primary/20 hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {tab === "runtime" ? (
          <RuntimeInspector {...props} />
        ) : null}
        {tab === "orchestration" ? (
          <OrchestrationPanel workspacePath={props.workspacePath} />
        ) : null}
        {tab === "providers" ? <ProviderPanel /> : null}
        {tab === "catalog" ? <CatalogPanel workspacePath={props.workspacePath} /> : null}
      </div>
    </div>
  );
}
