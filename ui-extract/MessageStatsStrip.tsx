import {
  Activity,
  Bot,
  Coins,
  Database,
  Hash,
  Layers3,
  MessageSquareText,
  ScanText,
  Sparkles,
} from "lucide-react";
import { StatPill } from "./StatPill";
import type { UsageStats } from "./types";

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
  return `$${value.toFixed(2)}`;
}

export interface MessageStatsStripProps {
  model?: string;
  provider?: string;
  usage?: UsageStats;
  stopReason?: string;
  responseId?: string;
}

export function MessageStatsStrip({
  model,
  provider,
  usage,
  stopReason,
  responseId,
}: MessageStatsStripProps) {
  const hasData = model || provider || usage || stopReason || responseId;
  if (!hasData) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-muted-foreground">
      <StatPill
        icon={Bot}
        label="Model"
        value={[provider, model].filter(Boolean).join(" / ") || null}
      />
      <StatPill
        icon={MessageSquareText}
        label="In"
        value={formatTokenCount(usage?.inputTokens)}
      />
      <StatPill icon={Sparkles} label="Out" value={formatTokenCount(usage?.outputTokens)} />
      <StatPill
        icon={Layers3}
        label="Cache R"
        value={formatTokenCount(usage?.cachedInputTokens)}
      />
      <StatPill
        icon={Database}
        label="Cache W"
        value={formatTokenCount(usage?.cacheWriteTokens)}
      />
      <StatPill icon={ScanText} label="Total" value={formatTokenCount(usage?.totalTokens)} />
      <StatPill icon={Coins} label="Cost" value={formatCost(usage?.cost)} />
      <StatPill icon={Activity} label="Stop" value={stopReason ?? null} />
      <StatPill
        icon={Hash}
        label="Response"
        value={responseId ? responseId.slice(0, 12) : null}
      />
    </div>
  );
}
