import { Activity, Cpu, GitCommitHorizontal, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RuntimeInfoPanel } from "@/ui-extract/RuntimeInfoPanel";
import { useControlPlaneStore } from "@/store/controlPlaneStore";
import type { McpServer, PiSession, Runtime } from "@/ui-extract/types";

interface RuntimeInspectorProps {
  runtime: Runtime;
  session: PiSession | null;
  protocolVersion: number | null;
  runtimeTransport: string | null;
  workspacePath: string;
  mcpServers: McpServer[];
}

export function RuntimeInspector({
  runtime,
  session,
  protocolVersion,
  runtimeTransport,
  workspacePath,
  mcpServers,
}: RuntimeInspectorProps) {
  const activityPhase = useControlPlaneStore((state) => state.activityPhase);
  const queue = useControlPlaneStore((state) => state.queue);
  const toolExecutions = useControlPlaneStore((state) => state.toolExecutions);
  const compaction = useControlPlaneStore((state) => state.compaction);
  const retry = useControlPlaneStore((state) => state.retry);
  const activeTools = Object.values(toolExecutions);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
        <RuntimeInfoPanel
          runtime={runtime}
          session={session}
          protocolVersion={protocolVersion}
          runtimeTransport={runtimeTransport}
          workspacePath={workspacePath}
          mcpServers={mcpServers}
          showPiControls
        />
      </section>

      <section className="grid gap-3">
        <article className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-primary" />
            <p className="text-sm font-semibold">Runtime activity</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
              phase {activityPhase}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
              steer queue {queue.steering.length}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
              follow-up queue {queue.followUp.length}
            </Badge>
          </div>
        </article>

        <article className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Wrench className="size-4 text-primary" />
            <p className="text-sm font-semibold">Tool activity</p>
          </div>
          {activeTools.length > 0 ? (
            <div className="mt-3 space-y-2">
              {activeTools.slice(-6).reverse().map((tool) => (
                <div key={tool.toolCallId} className="rounded-xl bg-muted/40 px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold">{tool.toolName}</p>
                    <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
                      {tool.phase}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">No tool executions captured in this session yet.</p>
          )}
        </article>

        <article className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <GitCommitHorizontal className="size-4 text-primary" />
            <p className="text-sm font-semibold">Compaction and retry</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
              compaction {compaction.phase}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
              retry {retry.phase}
            </Badge>
            {retry.attempt != null ? (
              <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                attempt {retry.attempt}
              </Badge>
            ) : null}
          </div>
          {compaction.errorMessage || retry.errorMessage || retry.finalError ? (
            <p className="mt-3 text-xs leading-5 text-rose-700">
              {compaction.errorMessage ?? retry.errorMessage ?? retry.finalError}
            </p>
          ) : null}
        </article>

        <article className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Cpu className="size-4 text-primary" />
            <p className="text-sm font-semibold">Session truth</p>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Live runtime events come from the active Pi SDK session. Historical messages still come from the persisted session file and sidecar metadata.
          </p>
        </article>
      </section>
    </div>
  );
}
