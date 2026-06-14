import { useState } from "react";
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Coins,
  Cpu,
  Database,
  Hash,
  Layers3,
  MessageSquareText,
  ScanText,
  Sparkles,
  Wrench,
} from "lucide-react";
import { cn } from "./lib/utils";
import { StatPill } from "./StatPill";
import type { SessionStats } from "./types";

function formatTokenCount(value: number | undefined | null): string | null {
  if (value == null) return null;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString();
}

function formatCost(value: number | undefined | null): string | null {
  if (value == null) return null;
  if (value === 0) return "$0.00";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 1) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}

function formatPercent(value: number | undefined | null): string | null {
  if (value == null) return null;
  return `${Math.round(value)}%`;
}

interface ContextPillProps {
  percent?: number | null;
  tokens?: number | null;
  window?: number | null;
}

function ContextPill({ percent, tokens, window: contextWindow }: ContextPillProps) {
  const clamped = percent == null ? 0 : Math.min(percent, 100);
  const tone = clamped > 90 ? "danger" : clamped > 70 ? "warning" : "success";
  const value =
    tokens != null && contextWindow != null
      ? `${formatTokenCount(tokens)} / ${formatTokenCount(contextWindow)}${percent != null ? ` (${formatPercent(clamped)})` : ""}`
      : percent != null
        ? formatPercent(clamped)
        : null;

  if (value == null) return null;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs whitespace-nowrap",
        tone === "success" && "border-emerald-500/25 bg-emerald-500/10",
        tone === "warning" && "border-amber-500/25 bg-amber-500/10",
        tone === "danger" && "border-destructive/25 bg-destructive/10",
      )}
    >
      <ScanText className="size-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">Ctx</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

export interface SessionStatsBarProps {
  stats?: SessionStats | null;
  isStreaming?: boolean;
}

export function SessionStatsBar({ stats, isStreaming = false }: SessionStatsBarProps) {
  const [expanded, setExpanded] = useState(false);
  const hasStats =
    stats != null &&
    Object.values(stats).some((v) => v != null);

  if (!isStreaming && !hasStats) return null;

  return (
    <div
      className={cn(
        "rounded-2xl border border-border/70 bg-muted/40 px-2.5 py-2 backdrop-blur-sm",
        isStreaming && "shadow-sm",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatPill
          icon={Activity}
          label="Status"
          value={isStreaming ? "Live" : hasStats ? "Idle" : "Ready"}
          tone={isStreaming ? "success" : "default"}
        />
        <ContextPill
          percent={stats?.contextPercent}
          tokens={stats?.contextTokens}
          window={stats?.contextWindow}
        />
        <StatPill icon={Coins} label="Cost" value={formatCost(stats?.cost)} />
        {!hasStats ? <StatPill icon={Activity} label="Stats" value="Loading…" /> : null}
        {hasStats ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-background"
            aria-expanded={expanded}
          >
            <span>More</span>
            {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        ) : null}
      </div>

      {expanded && hasStats ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/50 pt-2">
          <StatPill icon={Cpu} label="Window" value={formatTokenCount(stats?.contextWindow)} />
          <StatPill
            icon={MessageSquareText}
            label="In"
            value={formatTokenCount(stats?.inputTokens)}
          />
          <StatPill icon={Sparkles} label="Out" value={formatTokenCount(stats?.outputTokens)} />
          <StatPill
            icon={Layers3}
            label="Cache R"
            value={formatTokenCount(stats?.cachedInputTokens)}
          />
          <StatPill
            icon={Database}
            label="Cache W"
            value={formatTokenCount(stats?.cacheWriteTokens)}
          />
          <StatPill icon={ScanText} label="Total" value={formatTokenCount(stats?.totalTokens)} />
          <StatPill
            icon={Bot}
            label="Model"
            value={[stats?.provider, stats?.model].filter(Boolean).join(" / ") || null}
          />
          <StatPill
            icon={MessageSquareText}
            label="Msgs"
            value={
              stats?.totalMessages != null
                ? `${stats.totalMessages} (${stats.userMessages ?? 0}u/${stats.assistantMessages ?? 0}a)`
                : null
            }
          />
          <StatPill
            icon={Wrench}
            label="Tools"
            value={
              stats?.toolCalls != null || stats?.toolResults != null
                ? `${stats?.toolCalls ?? 0}/${stats?.toolResults ?? 0}`
                : null
            }
          />
          <StatPill
            icon={Cpu}
            label="Mode"
            value={stats?.toolMode === "read-only" ? "Read only" : (stats?.toolMode ?? null)}
          />
          <StatPill
            icon={Activity}
            label="Session"
            value={
              stats?.sessionState === "continued"
                ? "Continued"
                : stats?.sessionState === "new"
                  ? "New"
                  : null
            }
          />
          <StatPill
            icon={Hash}
            label="ID"
            value={stats?.sessionId ? stats.sessionId.slice(0, 8) : null}
          />
        </div>
      ) : null}
    </div>
  );
}
