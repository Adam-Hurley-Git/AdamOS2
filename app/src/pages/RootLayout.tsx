import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { AppSidebar } from "@/ui-extract/AppSidebar";
import { ConnectionBadge } from "@/ui-extract/ConnectionBadge";
import { ExtensionHost } from "@/features/extensions/ExtensionHost";
import { PendingDecisionsDialog } from "@/features/orchestration/PendingDecisionsDialog";
import { usePiStore } from "@/store/piStore";
import { Layers3, Network, LibraryBig, Bot, UserSquare2 } from "lucide-react";

export function RootLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const sessions = usePiStore((s) => s.sessions);
  const activeSessionPath = usePiStore((s) => s.activeSessionPath);
  const setActiveSession = usePiStore((s) => s.setActiveSession);
  const setSessions = usePiStore((s) => s.setSessions);
  const connectionStatus = usePiStore((s) => s.connectionStatus);

  const extraNavItems = [
    { isSection: true, label: "Control Plane" },
    {
      title: "Agents",
      href: "/agents",
      icon: UserSquare2,
      isActive: location.pathname === "/agents",
    },
    {
      title: "Orchestration",
      href: "/orchestration",
      icon: Layers3,
      isActive: location.pathname === "/orchestration",
    },
    {
      title: "Providers",
      href: "/providers",
      icon: Network,
      isActive: location.pathname === "/providers",
    },
    {
      title: "Catalog",
      href: "/catalog",
      icon: LibraryBig,
      isActive: location.pathname === "/catalog",
    },
    {
      title: "Runtime",
      href: "/runtime",
      icon: Bot,
      isActive: location.pathname === "/runtime",
    },
  ];

  function handleSelectSession(path: string) {
    setActiveSession(path);
    if (location.pathname !== "/chat" && location.pathname !== "/") {
      navigate("/chat");
    }
  }

  function handleDeleteSession(path: string) {
    const remaining = sessions.filter((s) => s.path !== path);
    setSessions(remaining);
    if (activeSessionPath === path) {
      setActiveSession(remaining[0]?.path ?? null);
    }
  }

  async function handleOpenTerminal(path: string) {
    const { wsAdapter } = await import("@/lib/wsAdapter");
    wsAdapter.openTerminalInSession(path);
  }

  async function handleNewSession() {
    const cwd = sessions[0]?.cwd || ".";
    const { wsAdapter } = await import("@/lib/wsAdapter");
    wsAdapter.newSession(cwd);
    // Navigate to chat page if not already there
    if (location.pathname !== "/chat" && location.pathname !== "/") {
      navigate("/chat");
    }
  }

  return (
    <>
      <AppSidebar
        sessions={sessions}
        activeSessionPath={activeSessionPath ?? ""}
        activePath={location.pathname}
        userName="Adam Hurley"
        userEmail="hurleyadam10@gmail.com"
        userInitials="AH"
        onNavigate={navigate}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onNewSession={handleNewSession}
        onOpenTerminal={handleOpenTerminal}
        extraNavItems={extraNavItems}
      >
        <Outlet />
      </AppSidebar>
      <ExtensionHost sessionPath={activeSessionPath} />
      <div className="fixed bottom-4 right-4 z-50">
        <ConnectionBadge status={connectionStatus} />
      </div>
      <PendingDecisionsDialog />
    </>
  );
}
