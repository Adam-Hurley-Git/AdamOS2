import { useState, type FC } from "react";
import { ArchiveIcon, MessageSquarePlusIcon, MoreHorizontalIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "./lib/utils";
import type { PiSession } from "./types";

// ---- Session item ----

export interface SessionItemProps {
  session: PiSession;
  isActive: boolean;
  onSelect: (path: string) => void;
  onDelete?: (path: string) => void;
  onArchive?: (path: string) => void;
}

export function SessionItem({
  session,
  isActive,
  onSelect,
  onDelete,
  onArchive,
}: SessionItemProps) {
  const [busy, setBusy] = useState(false);
  const isRunning = session.status === "running";

  const displayName =
    session.name ??
    session.path.split(/[/\\]/).pop() ??
    "Session";

  const withBusy = async (fn: () => Promise<void> | void) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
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
        <span className="truncate leading-5">{displayName}</span>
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
          />
        ))
      )}
    </div>
  );
};
