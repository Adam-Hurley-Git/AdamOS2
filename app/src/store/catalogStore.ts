import { create } from "zustand";
import type { CatalogSnapshot } from "../../../shared/control-plane-schema.ts";

interface CatalogStore {
  snapshot: CatalogSnapshot | null;
  status: "idle" | "unavailable";
  note: string;
  setSnapshot: (snapshot: CatalogSnapshot) => void;
  markUnavailable: (note: string) => void;
}

export const useCatalogStore = create<CatalogStore>((set) => ({
  snapshot: null,
  status: "idle",
  note: "",
  setSnapshot: (snapshot) => set({ snapshot, status: "idle", note: "" }),
  markUnavailable: (note) => set({ status: "unavailable", note }),
}));
