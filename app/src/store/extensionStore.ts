import { create } from "zustand";
import type {
  ExtensionDialogRequest,
  ExtensionUiState,
} from "../../../shared/control-plane-schema.ts";

interface ExtensionStore {
  sessionStates: Record<string, ExtensionUiState>;
  setState: (sessionPath: string, state: ExtensionUiState) => void;
  setPendingRequest: (sessionPath: string, request: ExtensionDialogRequest) => void;
  clearPendingRequest: (sessionPath: string, requestId?: string) => void;
  dismissNotification: (sessionPath: string, notificationId: string) => void;
  setEditorText: (sessionPath: string, text: string) => void;
  reset: () => void;
}

const initialState = {
  sessionStates: {} as Record<string, ExtensionUiState>,
};

export const useExtensionStore = create<ExtensionStore>((set) => ({
  ...initialState,
  setState: (sessionPath, state) =>
    set((store) => ({
      sessionStates: {
        ...store.sessionStates,
        [sessionPath]: state,
      },
    })),
  setPendingRequest: (sessionPath, request) =>
    set((store) => {
      const current = store.sessionStates[sessionPath];
      return {
        sessionStates: {
          ...store.sessionStates,
          [sessionPath]: {
            sessionPath,
            title: current?.title,
            editorText: current?.editorText,
            statuses: current?.statuses ?? {},
            widgets: current?.widgets ?? [],
            notifications: current?.notifications ?? [],
            unsupportedActions: current?.unsupportedActions ?? [],
            updatedAt: Date.now(),
            pendingRequest: request,
          },
        },
      };
    }),
  clearPendingRequest: (sessionPath, requestId) =>
    set((store) => {
      const current = store.sessionStates[sessionPath];
      if (!current) {
        return store;
      }
      if (requestId && current.pendingRequest?.id !== requestId) {
        return store;
      }
      return {
        sessionStates: {
          ...store.sessionStates,
          [sessionPath]: {
            ...current,
            pendingRequest: undefined,
            updatedAt: Date.now(),
          },
        },
      };
    }),
  dismissNotification: (sessionPath, notificationId) =>
    set((store) => {
      const current = store.sessionStates[sessionPath];
      if (!current) {
        return store;
      }
      return {
        sessionStates: {
          ...store.sessionStates,
          [sessionPath]: {
            ...current,
            notifications: current.notifications.filter((entry) => entry.id !== notificationId),
            updatedAt: Date.now(),
          },
        },
      };
    }),
  setEditorText: (sessionPath, text) =>
    set((store) => {
      const current = store.sessionStates[sessionPath];
      if (!current) {
        return {
          sessionStates: {
            ...store.sessionStates,
            [sessionPath]: {
              sessionPath,
              editorText: text,
              statuses: {},
              widgets: [],
              notifications: [],
              unsupportedActions: [],
              updatedAt: Date.now(),
            },
          },
        };
      }
      return {
        sessionStates: {
          ...store.sessionStates,
          [sessionPath]: {
            ...current,
            editorText: text,
            updatedAt: Date.now(),
          },
        },
      };
    }),
  reset: () => set(initialState),
}));
