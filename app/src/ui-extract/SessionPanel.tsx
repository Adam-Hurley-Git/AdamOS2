import { useState, type FC } from "react";
import { ArchiveIcon, MessageSquarePlusIcon, MoreHorizontalIcon, Trash2Icon, Settings2, TerminalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "./lib/utils";
import type { PiSession } from "./types";
import { SessionAssignmentDialog } from "../features/sessions/SessionAssignmentDialog";

// ---- Session item ----

export interface SessionItemProps {
  session: PiSession;
  isActive: boolean;
  onSelect: (path: string) => void;
  onDelete?: (path: string) => void;
  onArchive?: (path: string) => void;
  onOpenTerminal?: (path: string) => void;
}

export function SessionItem({
  session,
  isActive,
  onSelect,
  onDelete,
  onArchive,
  onOpenTerminal,
}: SessionItemProps) {
  const [busy, setBusy] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const isRunning = session.status === "running";

  const displayName =
    session.name ??
    session.path.split(/[/\\]/).pop() ??
    "Session";
  const summaryBits = [
    session.assignments?.modelWorkflowPolicyId,
    session.assignments?.personalityId,
    session.activeRunCount ? `${session.activeRunCount} run${session.activeRunCount === 1 ? "" : "s"}` : undefined,
  ].filter(Boolean);
  const queuedCount =
    (session.runtime?.queue?.steeringCount ?? 0) + (session.runtime?.queue?.followUpCount ?? 0);
  const runtimeBits = [
    session.runtime?.modelLabel,
    session.runtime?.thinkingLevel && session.runtime.thinkingLevel !== "off"
      ? `thinking:${session.runtime.thinkingLevel}`
      : undefined,
    queuedCount > 0 ? `${queuedCount} queued` : undefined,
    session.runtime?.compaction?.phase === "start"
      ? "compacting"
      : session.runtime?.retry?.phase === "start"
        ? `retry ${session.runtime.retry.attempt ?? "?"}/${session.runtime.retry.maxAttempts ?? "?"}`
        : undefined,
    session.runtime?.extensionTitle ? `ext:${session.runtime.extensionTitle}` : undefined,
  ].filter(Boolean);

  const withBusy = async (fn: () => Promise<void> | void) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const openTerminal = (e: React.MouseEvent) => {
    e.stopPropagation();
    console.log('[SessionPanel] Terminal button clicked for session:', session.path);
    if (onOpenTerminal) {
      console.log('[SessionPanel] Calling onOpenTerminal');
      onOpenTerminal(session.path);
    } else {
      console.error('[SessionPanel] onOpenTerminal callback is not provided');
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-active={isActive || undefined}
      className={cn(
        "group relative flex cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-sm",
        "hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        isActive && "bg-accent text-accent-foreground",
      )}
      onClick={() => onSelect(session.path)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(session.path);
        }
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate leading-5">{displayName}</span>
          <Button
            variant="ghost"
            size="icon"
            className="size-5 shrink-0 hover:bg-accent"
            onClick={(e) => {
              console.log('[SessionPanel] Terminal button CLICKED for session:', session.path);
              openTerminal(e);
            }}
            title="Open Terminal"
          >
            <TerminalIcon className="size-3" />
          </Button>
        </div>
        {session.lastMessage ? (
          <span className="text-muted-foreground mt-0.5 truncate text-xs">
            {session.lastMessage}
          </span>
        ) : null}
        {summaryBits.length > 0 ? (
          <span className="mt-1 truncate text-[11px] text-muted-foreground">
            {summaryBits.join(" · ")}
          </span>
        ) : null}
        {runtimeBits.length > 0 ? (
          <span className="mt-1 truncate text-[11px] text-muted-foreground">
            {runtimeBits.join(" · ")}
          </span>
        ) : null}
        {isRunning ? (
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            Running
          </span>
        ) : null}
      </div>

      {(onDelete || onArchive) ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={busy}
            onClick={(e) => e.stopPropagation()}
            aria-label="More options"
            className={cn(
              "text-muted-foreground hover:text-foreground hover:bg-accent",
              "inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md",
              "opacity-0 group-hover:opacity-100 transition-opacity",
              isActive && "opacity-100",
            )}
          >
            <MoreHorizontalIcon className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                setShowAssign(true);
              }}
              className="gap-2"
            >
              <Settings2 className="size-3.5" />
              Assign Policies
            </DropdownMenuItem>
            {onArchive ? (
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  void withBusy(() => onArchive(session.path));
                }}
                className="gap-2"
              >
                <ArchiveIcon className="size-3.5" />
                Archive
              </DropdownMenuItem>
            ) : null}
            {onDelete ? (
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  void withBusy(() => onDelete(session.path));
                }}
                className="text-destructive gap-2"
              >
                <Trash2Icon className="size-3.5" />
                Delete
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      {showAssign && (
        <SessionAssignmentDialog
          session={session}
          onClose={() => setShowAssign(false)}
        />
      )}
    </div>
  );
}

// ---- Session panel ----

export interface SessionPanelProps {
  sessions?: PiSession[];
  activeSessionPath?: string | null;
  isLoading?: boolean;
  onSelectSession?: (path: string) => void;
  onNewSession?: () => void;
  onDeleteSession?: (path: string) => void;
  onArchiveSession?: (path: string) => void;
  onOpenTerminal?: (path: string) => void;
  className?: string;
}

export const SessionPanel: FC<SessionPanelProps> = ({
  sessions = [],
  activeSessionPath,
  isLoading = false,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onArchiveSession,
  onOpenTerminal,
  className,
}) => {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <Button
        variant="ghost"
        size="sm"
        className="mb-1 h-8 w-full justify-start gap-2 rounded-lg px-2 text-sm"
        onClick={onNewSession}
      >
        <MessageSquarePlusIcon className="size-3.5" />
        New chat
      </Button>

      {isLoading ? (
        <p className="text-muted-foreground px-2 py-1 text-xs">Loading sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="text-muted-foreground px-2 py-1 text-xs">No conversations yet.</p>
      ) : (
        sessions.map((session) => (
          <SessionItem
            key={session.path}
            session={session}
            isActive={session.path === activeSessionPath}
            onSelect={onSelectSession ?? (() => {})}
            onDelete={onDeleteSession}
            onArchive={onArchiveSession}
            onOpenTerminal={onOpenTerminal}
          />
        ))
      )}
    </div>
  );
};
