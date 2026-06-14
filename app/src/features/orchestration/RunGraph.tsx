import { Badge } from "@/components/ui/badge";
import type { RunRecord } from "../../../../shared/control-plane-schema.ts";

interface RunGraphProps {
  runs: RunRecord[];
  selectedRunId: string | null;
  onSelectRun: (runId: string) => void;
}

function stateTone(state: RunRecord["state"]): string {
  switch (state) {
    case "completed":
      return "bg-emerald-500/10 text-emerald-700";
    case "failed":
      return "bg-rose-500/10 text-rose-700";
    case "active":
      return "bg-sky-500/10 text-sky-700";
    case "waiting_for_input":
    case "waiting_for_parent":
      return "bg-amber-500/10 text-amber-700";
    case "cancelled":
      return "bg-slate-500/10 text-slate-700";
    default:
      return "bg-slate-500/10 text-slate-700";
  }
}

export function RunGraph({ runs, selectedRunId, onSelectRun }: RunGraphProps) {
  const childrenByParent = new Map<string, RunRecord[]>();
  const roots: RunRecord[] = [];

  for (const run of runs) {
    if (!run.parentRunId) {
      roots.push(run);
      continue;
    }

    const siblings = childrenByParent.get(run.parentRunId) ?? [];
    siblings.push(run);
    childrenByParent.set(run.parentRunId, siblings);
  }

  const renderRun = (run: RunRecord, depth: number) => {
    const children = childrenByParent.get(run.runId) ?? [];
    const isSelected = selectedRunId === run.runId;

    return (
      <div key={run.runId} className="space-y-2">
        <button
          type="button"
          onClick={() => onSelectRun(run.runId)}
          className={`w-full rounded-2xl border px-3 py-3 text-left transition-colors ${
            isSelected
              ? "border-primary/40 bg-primary/5"
              : "border-border/60 bg-background hover:border-primary/20 hover:bg-muted/30"
          }`}
          style={{ marginLeft: depth * 12 }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{run.role}</p>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                {run.objective}
              </p>
            </div>
            <Badge className={`rounded-full px-2 py-0.5 text-[10px] ${stateTone(run.state)}`}>
              {run.state}
            </Badge>
          </div>
        </button>

        {children.length > 0 ? (
          <div className="space-y-2">
            {children.map((child) => renderRun(child, depth + 1))}
          </div>
        ) : null}
      </div>
    );
  };

  if (roots.length === 0) {
    return <p className="text-xs text-muted-foreground">No runs recorded yet.</p>;
  }

  return <div className="space-y-2">{roots.map((run) => renderRun(run, 0))}</div>;
}
