import type { ComponentType } from "react";
import { cn } from "./lib/utils";

export type StatTone = "default" | "success" | "warning" | "danger";

export interface StatPillProps {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string | null | undefined;
  tone?: StatTone;
}

export function StatPill({ icon: Icon, label, value, tone = "default" }: StatPillProps) {
  if (value == null) return null;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs whitespace-nowrap",
        tone === "default" && "border-border/60 bg-background/70",
        tone === "success" &&
          "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        tone === "warning" &&
          "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        tone === "danger" && "border-destructive/25 bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="size-3.5" />
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}
