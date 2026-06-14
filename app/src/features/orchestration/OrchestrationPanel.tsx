import { useEffect, useState } from "react";
import { Bot, GitBranch, Layers3, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrchestrationStore } from "@/store/orchestrationStore";
import { useProviderStore } from "@/store/providerStore";
import { wsAdapter } from "@/lib/wsAdapter";
import { AgentCard } from "./AgentCard";
import { RunGraph } from "./RunGraph";
import { RunDetail } from "./RunDetail";
import type { OrchestrationRequest } from "../../../../shared/control-plane-schema.ts";

type LaunchMode = "single" | "chain" | "parallel";

interface OrchestrationPanelProps {
  workspacePath: string;
}

function buildRequest(
  mode: LaunchMode,
  role: string,
  objective: string,
  workspacePath: string,
  asyncMode: boolean,
): OrchestrationRequest | null {
  const trimmedObjective = objective.trim();
  if (!trimmedObjective || !workspacePath.trim()) {
    return null;
  }

  if (mode === "single") {
    return {
      cwd: workspacePath,
      async: asyncMode,
      root: { kind: "task", agent: role, task: trimmedObjective },
    };
  }

  if (mode === "chain") {
    return {
      cwd: workspacePath,
      async: asyncMode,
      root: {
        kind: "chain",
        steps: [
          { kind: "task", agent: "scout", task: `Map the code, risks, and relevant files for: ${trimmedObjective}` },
          { kind: "task", agent: "planner", task: `Create an implementation plan for: ${trimmedObjective}\n\nUse this evidence:\n{previous}` },
          { kind: "task", agent: "worker", task: `Implement: ${trimmedObjective}\n\nUse this plan:\n{previous}` },
          { kind: "task", agent: "reviewer", task: `Review the result for regressions, quality issues, and missing tests:\n{previous}` },
        ],
      },
    };
  }

  const branchTasks = trimmedObjective
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (branchTasks.length < 2) {
    return null;
  }

  return {
    cwd: workspacePath,
    async: asyncMode,
    root: {
      kind: "parallel",
      concurrency: Math.min(branchTasks.length, 3),
      branches: branchTasks.map((task) => ({
        kind: "task" as const,
        agent: role,
        task,
      })),
    },
  };
}

export function OrchestrationPanel({ workspacePath }: OrchestrationPanelProps) {
  const agents = useOrchestrationStore((state) => state.agents);
  const runs = useOrchestrationStore((state) => state.runs);
  const resolutions = useProviderStore((state) => state.resolutions);
  const [mode, setMode] = useState<LaunchMode>("chain");
  const [role, setRole] = useState("worker");
  const [objective, setObjective] = useState("");
  const [asyncMode, setAsyncMode] = useState(true);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedRunId && runs.some((run) => run.runId === selectedRunId)) {
      return;
    }

    setSelectedRunId(runs.at(-1)?.runId ?? null);
  }, [runs, selectedRunId]);

  const selectedRun = runs.find((run) => run.runId === selectedRunId) ?? null;
  const selectedResolution = resolutions.find((entry) => entry.runId === selectedRunId)?.resolution;

  function launchOrchestration() {
    const request = buildRequest(mode, role, objective, workspacePath, asyncMode);
    if (!request) {
      return;
    }

    wsAdapter.launchOrchestration(request);
    setObjective("");
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-border/70 bg-card/90 p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="rounded-2xl bg-primary/10 p-2 text-primary">
            <Play className="size-4" />
          </div>
          <div>
            <p className="text-sm font-semibold">Launch orchestration</p>
            <p className="text-xs text-muted-foreground">
              Run a direct task, a scout-to-review chain, or newline-based parallel work.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {([
            { value: "single", label: "Single task", icon: Bot },
            { value: "chain", label: "Build chain", icon: GitBranch },
            { value: "parallel", label: "Parallel", icon: Layers3 },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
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

        <div className="mt-4 grid gap-3">
          <Input
            value={role}
            onChange={(event) => setRole(event.target.value)}
            placeholder="worker"
            className="h-9 rounded-xl"
          />
          <textarea
            value={objective}
            onChange={(event) => setObjective(event.target.value)}
            placeholder={
              mode === "parallel"
                ? "One branch task per line"
                : "Describe the outcome you want the agents to produce"
            }
            className="min-h-28 rounded-2xl border border-border/70 bg-background px-3 py-3 text-sm outline-none ring-0 placeholder:text-muted-foreground"
          />
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={asyncMode}
              onChange={(event) => setAsyncMode(event.target.checked)}
            />
            Run in background
          </label>
          <Button
            onClick={launchOrchestration}
            disabled={!workspacePath.trim() || !objective.trim()}
            className="h-9 rounded-xl"
          >
            Launch
          </Button>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold">Agents</p>
          <span className="text-xs text-muted-foreground">{agents.length} tracked</span>
        </div>
        <div className="grid gap-3">
          {agents.length > 0 ? (
            agents.map((agent) => (
              <AgentCard key={agent.agentId} agent={agent} onTerminate={(agentId) => wsAdapter.terminateAgent(agentId)} />
            ))
          ) : (
            <p className="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-xs text-muted-foreground">
              No orchestration agents have been created yet.
            </p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Run graph</p>
          <span className="text-xs text-muted-foreground">{runs.length} runs</span>
        </div>
        <RunGraph runs={runs} selectedRunId={selectedRunId} onSelectRun={setSelectedRunId} />
      </section>

      <section className="space-y-3">
        <p className="text-sm font-semibold">Run detail</p>
        <RunDetail run={selectedRun} resolution={selectedResolution} />
      </section>
    </div>
  );
}
