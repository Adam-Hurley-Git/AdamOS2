import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { RootLayout } from "./pages/RootLayout";
import { ChatPage } from "./pages/ChatPage";
import { AgentsPage } from "./pages/AgentsPage";
import { AgentDetailPage } from "./pages/AgentDetailPage";
import { OrchestrationPage } from "./pages/OrchestrationPage";
import { ProvidersPage } from "./pages/ProvidersPage";
import { CatalogPage } from "./pages/CatalogPage";
import { RuntimePage } from "./pages/RuntimePage";
import { wsAdapter } from "./lib/wsAdapter";
import { usePiStore } from "./store/piStore";

export default function App() {
  const activeSessionPath = usePiStore((s) => s.activeSessionPath);

  // Fetch available models from Pi on mount — supplements ws.onopen in case
  // the WebSocket was already connected before React hydrated or models changed
  // after connection (e.g., user added a new provider to Pi config).
  useEffect(() => {
    wsAdapter.requestModels();
    wsAdapter.requestControlPlaneState();
  }, []);

  // Subscribe to the active session whenever it changes (also re-subscribes on reconnect via wsAdapter)
  useEffect(() => {
    if (activeSessionPath) {
      wsAdapter.subscribeSession(activeSessionPath);
    }
  }, [activeSessionPath]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootLayout />}>
          <Route index element={<Navigate to="/chat" replace />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="agents" element={<AgentsPage />} />
          <Route path="agents/:agentId" element={<AgentDetailPage />} />
          <Route path="orchestration" element={<OrchestrationPage />} />
          <Route path="providers" element={<ProvidersPage />} />
          <Route path="catalog" element={<CatalogPage />} />
          <Route path="runtime" element={<RuntimePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
