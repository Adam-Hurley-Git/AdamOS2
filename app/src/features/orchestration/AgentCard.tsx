import { SquareTerminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AgentInstance } from "../../../../shared/control-plane-schema.ts";

const STATE_TONE: Record<AgentInstance["state"], string> = {
  idle: "bg-slate-500/10 text-slate-700",
  active: "bg-emerald-500/10 text-emerald-700",
  waiting: "bg-amber-500/10 text-amber-700",
  completed: "bg-sky-500/10 text-sky-700",
  failed: "bg-rose-500/10 text-rose-700",
};

interface AgentCardProps {
  agent: AgentInstance;
  onTerminate: (agentId: string) => void;
}

export function AgentCard({ agent, onTerminate }: AgentCardProps) {
  return (
    <article className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <SquareTerminal className="size-4 text-muted-foreground" />
            <p className="truncate text-sm font-semibold">{agent.role}</p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{agent.modelPolicy}</p>
        </div>
        <Badge className={`rounded-full px-2 py-0.5 text-[10px] ${STATE_TONE[agent.state]}`}>
          {agent.state}
        </Badge>
      </div>

      {agent.task ? (
        <p className="mt-3 line-clamp-3 text-xs leading-5 text-foreground/80">{agent.task}</p>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">No task assigned yet.</p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="truncate">{agent.sessionPath.split(/[/\\]/).pop()}</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 rounded-full px-2 text-[11px]"
          onClick={() => onTerminate(agent.agentId)}
        >
          Terminate
        </Button>
      </div>
    </article>
  );
}
