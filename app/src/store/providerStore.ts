import { create } from "zustand";
import type {
  ControlPlaneEvent,
  ModelResolution,
  ModelWorkflowPolicy,
  ProviderHealth,
} from "../../../shared/control-plane-schema.ts";

interface ResolutionRecord {
  runId: string;
  resolution: ModelResolution;
  resolvedAt: number;
}

interface ProviderStore {
  policies: ModelWorkflowPolicy[];
  health: ProviderHealth[];
  resolutions: ResolutionRecord[];
  setSnapshot: (policies: ModelWorkflowPolicy[], health: ProviderHealth[]) => void;
  applyEvent: (event: ControlPlaneEvent) => void;
  reset: () => void;
}

function upsertHealth(health: ProviderHealth[], next: ProviderHealth): ProviderHealth[] {
  const index = health.findIndex(
    (entry) => entry.providerId === next.providerId && entry.modelId === next.modelId,
  );
  if (index === -1) {
    return [...health, next];
  }

  const updated = [...health];
  updated[index] = next;
  return updated;
}

function upsertResolution(
  resolutions: ResolutionRecord[],
  next: ResolutionRecord,
): ResolutionRecord[] {
  const filtered = resolutions.filter((entry) => entry.runId !== next.runId);
  return [next, ...filtered].slice(0, 24);
}

const initialState = {
  policies: [] as ModelWorkflowPolicy[],
  health: [] as ProviderHealth[],
  resolutions: [] as ResolutionRecord[],
};

export const useProviderStore = create<ProviderStore>((set) => ({
  ...initialState,
  setSnapshot: (policies, health) => set({ policies, health }),
  applyEvent: (event) =>
    set((state) => {
      if (event.domain !== "provider") {
        return state;
      }

      switch (event.kind) {
        case "circuit_state_changed":
          return { health: upsertHealth(state.health, event.health) };
        case "model_resolved":
          return {
            resolutions: upsertResolution(state.resolutions, {
              runId: event.runId,
              resolution: event.resolution,
              resolvedAt: Date.now(),
            }),
          };
      }
    }),
  reset: () => set(initialState),
}));
