import { type ReactNode } from "react";
import { BotIcon, MessageSquareIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { cn } from "./lib/utils";
import { NavMain } from "./NavMain";
import { SiteHeader } from "./SiteHeader";
import type { NavItem, PiSession } from "./types";

// ---- Nav data builder ----

function buildDefaultNav(
  sessions: PiSession[],
  activeSessionPath: string | undefined,
  onSelectSession?: (path: string) => void,
  onDeleteSession?: (path: string) => void,
  onNewSession?: () => void,
): NavItem[] {
  const sessionChildren: NavItem[] = sessions.map((s) => ({
    key: s.path,
    title: s.name ?? s.path.split(/[/\\]/).pop() ?? "Session",
    href: s.path,
    isActive: s.path === activeSessionPath,
    onChildDelete: onDeleteSession ? () => onDeleteSession(s.path) : undefined,
  }));

  return [
    {
      isSection: true,
      label: "Workspace",
    },
    {
      title: "Chat",
      icon: MessageSquareIcon,
      children: sessionChildren,
      footerAction: onNewSession
        ? { title: "New chat", href: "__new__" }
        : undefined,
    },
  ];
}

// ---- User footer ----

interface UserFooterProps {
  userName?: string;
  userEmail?: string;
  userInitials?: string;
  onSettingsClick?: () => void;
}

function UserFooter({
  userName = "Adam Hurley",
  userEmail = "",
  userInitials = "AH",
  onSettingsClick,
}: UserFooterProps) {
  return (
    <SidebarFooter className="border-t">
      <div
        role={onSettingsClick ? "button" : undefined}
        tabIndex={onSettingsClick ? 0 : undefined}
        onClick={onSettingsClick}
        onKeyDown={(e) => {
          if (onSettingsClick && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onSettingsClick();
          }
        }}
        className={cn(
          "group flex items-center gap-2.5 rounded-lg px-2 py-2.5",
          onSettingsClick && "cursor-pointer hover:bg-accent transition-colors",
        )}
      >
        <Avatar className="size-7 shrink-0">
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
            {userInitials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium leading-none">{userName}</p>
          {userEmail ? (
            <p className="text-muted-foreground mt-0.5 truncate text-xs">{userEmail}</p>
          ) : null}
        </div>
        {onSettingsClick ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-muted-foreground size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
            aria-hidden
          >
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx={12} cy={12} r={3} />
          </svg>
        ) : null}
      </div>
    </SidebarFooter>
  );
}

// ---- AppSidebar ----

export interface AppSidebarProps {
  /** Page content — rendered in the main area to the right of the sidebar */
  children: ReactNode;
  /** Currently active route path (used to highlight nav items and detect active session) */
  activePath?: string;
  /** Pi sessions to show in the Chat nav group */
  sessions?: PiSession[];
  activeSessionPath?: string;
  /** User info for footer */
  userName?: string;
  userEmail?: string;
  userInitials?: string;
  /** Navigation callback — receives the href from a NavItem */
  onNavigate?: (href: string) => void;
  onSelectSession?: (path: string) => void;
  onDeleteSession?: (path: string) => void;
  onNewSession?: () => void;
  onSearch?: (query: string) => void;
  onSettingsClick?: () => void;
  onSignOutClick?: () => void;
  /** Extra nav items to append above/below default items */
  extraNavItems?: NavItem[];
  className?: string;
}

export function AppSidebar({
  children,
  activePath,
  sessions = [],
  activeSessionPath,
  userName = "Adam Hurley",
  userEmail = "",
  userInitials = "AH",
  onNavigate,
  onSelectSession,
  onDeleteSession,
  onNewSession,
  onSearch,
  onSettingsClick,
  onSignOutClick,
  extraNavItems = [],
  className,
}: AppSidebarProps) {
  const handleNavigate = (href: string) => {
    if (href === "__new__") {
      onNewSession?.();
      return;
    }
    // Session paths don't start with '/' — treat as session selection
    if (!href.startsWith("/") && onSelectSession) {
      onSelectSession(href);
      return;
    }
    onNavigate?.(href);
  };

  const navItems: NavItem[] = [
    ...buildDefaultNav(
      sessions,
      activeSessionPath,
      handleNavigate,
      onDeleteSession,
      onNewSession,
    ),
    ...extraNavItems,
  ];

  return (
    <SidebarProvider>
      <Sidebar
        collapsible="icon"
        className={cn("border-r", className)}
      >
        {/* Logo / brand */}
        <SidebarHeader className="border-b py-3">
          <button
            type="button"
            onClick={() => handleNavigate("/")}
            className="flex items-center gap-2 px-3"
            aria-label="Home"
          >
            <div className="bg-primary flex size-7 shrink-0 items-center justify-center rounded-lg">
              <BotIcon className="text-primary-foreground size-4" />
            </div>
            <span className="font-semibold tracking-tight">Pi Assistant</span>
          </button>
        </SidebarHeader>

        <SidebarContent className="py-2 px-2">
          <NavMain
            items={navItems}
            activePath={activePath ?? activeSessionPath}
            onNavigate={handleNavigate}
          />
        </SidebarContent>

        <SidebarSeparator />

        <UserFooter
          userName={userName}
          userEmail={userEmail}
          userInitials={userInitials}
          onSettingsClick={onSettingsClick}
        />

        <SidebarRail />
      </Sidebar>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-10">
          <SiteHeader
            onSearch={onSearch}
            userName={userName}
            userEmail={userEmail}
            userInitials={userInitials}
            onSettingsClick={onSettingsClick}
            onSignOutClick={onSignOutClick}
          />
        </div>
        <main className="flex flex-1 flex-col overflow-hidden">
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
