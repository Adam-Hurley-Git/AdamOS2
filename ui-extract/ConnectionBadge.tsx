import { cn } from "./lib/utils";
import type { ConnectionStatus } from "./types";

export interface ConnectionBadgeProps {
  status: ConnectionStatus;
  className?: string;
}

export function ConnectionBadge({ status, className }: ConnectionBadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
        status === "connected" &&
          "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        status === "connecting" &&
          "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        status === "disconnected" && "border-destructive/25 bg-destructive/10 text-destructive",
        className,
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "connected" && "bg-emerald-500",
          status === "connecting" && "bg-amber-500 animate-pulse",
          status === "disconnected" && "bg-destructive",
        )}
      />
      <span className="capitalize">{status}</span>
    </div>
  );
}
