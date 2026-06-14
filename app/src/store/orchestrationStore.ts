import { create } from "zustand";
import type { AgentInstance, ControlPlaneEvent, RunRecord } from "../../../shared/control-plane-schema.ts";

interface OrchestrationStore {
  agents: AgentInstance[];
  runs: RunRecord[];
  setAgents: (agents: AgentInstance[]) => void;
  setRuns: (runs: RunRecord[]) => void;
  applyEvent: (event: ControlPlaneEvent) => void;
  reset: () => void;
}

function upsertAgent(agents: AgentInstance[], next: AgentInstance): AgentInstance[] {
  const index = agents.findIndex((agent) => agent.agentId === next.agentId);
  if (index === -1) {
    return [next, ...agents];
  }

  const updated = [...agents];
  updated[index] = next;
  return updated;
}

function upsertRun(runs: RunRecord[], next: RunRecord): RunRecord[] {
  const index = runs.findIndex((run) => run.runId === next.runId);
  if (index === -1) {
    return [...runs, next];
  }

  const updated = [...runs];
  updated[index] = next;
  return updated;
}

const initialState = {
  agents: [] as AgentInstance[],
  runs: [] as RunRecord[],
};

export const useOrchestrationStore = create<OrchestrationStore>((set) => ({
  ...initialState,
  setAgents: (agents) => set({ agents }),
  setRuns: (runs) => set({ runs }),
  applyEvent: (event) =>
    set((state) => {
      if (event.domain !== "orchestration") {
        return state;
      }

      switch (event.kind) {
        case "agent_status":
          return { agents: upsertAgent(state.agents, event.agent) };
        case "run_created":
        case "run_updated":
        case "run_completed":
          return { runs: upsertRun(state.runs, event.run) };
      }
    }),
  reset: () => set(initialState),
}));
