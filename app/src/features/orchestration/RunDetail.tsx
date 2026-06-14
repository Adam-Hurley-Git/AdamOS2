import { Badge } from "@/components/ui/badge";
import type { ModelResolution, RunRecord } from "../../../../shared/control-plane-schema.ts";

interface RunDetailProps {
  run: RunRecord | null;
  resolution?: ModelResolution;
}

export function RunDetail({ run, resolution }: RunDetailProps) {
  if (!run) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 px-4 py-6 text-xs text-muted-foreground">
        Select a run to inspect its evidence, result, and model routing.
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/70 bg-card/80 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{run.role}</p>
          <p className="mt-1 text-xs text-muted-foreground">{run.modelPolicy}</p>
        </div>
        <Badge variant="outline" className="rounded-full px-2 py-0.5 text-[10px]">
          {run.state}
        </Badge>
      </div>

      <section>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Objective
        </p>
        <p className="mt-2 text-xs leading-5 text-foreground/85">{run.objective}</p>
      </section>

      {resolution ? (
        <section>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Model Routing
          </p>
          <p className="mt-2 text-xs leading-5 text-foreground/85">{resolution.reason}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
              {resolution.selected.providerId}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
              {resolution.selected.modelId}
            </Badge>
            {resolution.selected.thinkingLevel ? (
              <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                thinking {resolution.selected.thinkingLevel}
              </Badge>
            ) : null}
          </div>
        </section>
      ) : null}

      {run.evidence?.length ? (
        <section>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Evidence
          </p>
          <div className="mt-2 space-y-2">
            {run.evidence.map((entry, index) => (
              <pre
                key={`${run.runId}-evidence-${index}`}
                className="overflow-x-auto rounded-xl bg-muted/40 px-3 py-2 text-xs whitespace-pre-wrap text-foreground/80"
              >
                {entry}
              </pre>
            ))}
          </div>
        </section>
      ) : null}

      {run.result ? (
        <section>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Result
          </p>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-muted/40 px-3 py-3 text-xs whitespace-pre-wrap text-foreground/85">
            {run.result.summary}
          </pre>
        </section>
      ) : null}

      {run.decisions?.length ? (
        <section>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Pending Decisions
          </p>
          <div className="mt-2 space-y-3">
            {run.decisions.map((decision) => (
              <div key={decision.id} className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3">
                <p className="text-xs font-semibold text-foreground/90">{decision.prompt}</p>
                {decision.options && decision.options.length > 0 ? (
                  <div className="mt-3 flex flex-col gap-2">
                    {decision.options.map((opt, idx) => (
                      <button
                        key={`${decision.id}-opt-${idx}`}
                        className="rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-left text-xs transition-colors hover:bg-background"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
