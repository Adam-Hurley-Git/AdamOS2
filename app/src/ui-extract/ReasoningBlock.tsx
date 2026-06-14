import { memo, useState } from "react";
import { BrainIcon, ChevronDownIcon } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "./lib/utils";

const ANIMATION_DURATION = 200;

export interface ReasoningBlockProps {
  isStreaming?: boolean;
  duration?: number;
  children: React.ReactNode;
  className?: string;
  showHeader?: boolean;
}

function ReasoningBlockImpl({
  isStreaming = false,
  duration,
  children,
  className,
  showHeader = true,
}: ReasoningBlockProps) {
  // Always start expanded when streaming, so reasoning is visible as it streams in
  const [open, setOpen] = useState(true);
  const durationText = duration ? ` (${duration}s)` : "";

  // During streaming, always show full reasoning content in expanded state
  if (!showHeader) {
    return (
      <div className={cn("group/reasoning-root mb-4 w-full rounded-lg border px-3 py-2", className)}>
        <div className="text-muted-foreground flex items-center gap-2 py-1 text-sm">
          <BrainIcon className="size-4 shrink-0" />
          <span className="text-xs font-medium uppercase">Reasoning</span>
          {isStreaming ? (
            <span className="text-xs text-muted-foreground animate-pulse">Thinking...</span>
          ) : null}
        </div>
        {/* Full reasoning content always visible and expanded during streaming */}
        <div className="text-muted-foreground text-sm leading-relaxed pt-2 space-y-4 max-h-96 overflow-y-auto">
          {children}
        </div>
      </div>
    );
  }

  return (
    <Collapsible
      data-slot="reasoning-root"
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "group/reasoning-root mb-4 w-full rounded-lg border px-3 py-2",
        className,
      )}
      style={{ "--animation-duration": `${ANIMATION_DURATION}ms` } as React.CSSProperties}
    >
      {/* Trigger */}
      <CollapsibleTrigger
        data-slot="reasoning-trigger"
        className="group/trigger text-muted-foreground hover:text-foreground flex max-w-[75%] items-center gap-2 py-1 text-sm transition-colors"
      >
        <BrainIcon className="size-4 shrink-0" />
        <span className="relative inline-block leading-none">
          <span>Reasoning{durationText}</span>
          {isStreaming ? (
            <span
              aria-hidden
              className="shimmer pointer-events-none absolute inset-0 motion-reduce:animate-none"
            >
              Reasoning{durationText}
            </span>
          ) : null}
        </span>
        <ChevronDownIcon
          className={cn(
            "mt-0.5 size-4 shrink-0",
            "transition-transform ease-out",
            "duration-(--animation-duration)",
            "group-data-[state=closed]/trigger:-rotate-90",
            "group-data-[state=open]/trigger:rotate-0",
          )}
        />
      </CollapsibleTrigger>

      {/* Content */}
      <CollapsibleContent
        data-slot="reasoning-content"
        className={cn(
          "text-muted-foreground relative overflow-hidden text-sm outline-none",
          "group/collapsible-content ease-out",
          "data-[state=closed]:animate-collapsible-up",
          "data-[state=open]:animate-collapsible-down",
          "data-[state=closed]:fill-mode-forwards",
          "data-[state=closed]:pointer-events-none",
          "data-[state=open]:duration-(--animation-duration)",
          "data-[state=closed]:duration-(--animation-duration)",
        )}
      >
        {/* Scrollable text */}
        <div
          className={cn(
            "relative z-0 max-h-64 space-y-4 overflow-y-auto ps-6 pt-2 pb-2 leading-relaxed",
            "transform-gpu transition-[transform,opacity]",
            "group-data-[state=open]/collapsible-content:animate-in",
            "group-data-[state=closed]/collapsible-content:animate-out",
            "group-data-[state=open]/collapsible-content:fade-in-0",
            "group-data-[state=closed]/collapsible-content:fade-out-0",
            "group-data-[state=open]/collapsible-content:slide-in-from-top-4",
            "group-data-[state=closed]/collapsible-content:slide-out-to-top-4",
            "group-data-[state=open]/collapsible-content:duration-(--animation-duration)",
            "group-data-[state=closed]/collapsible-content:duration-(--animation-duration)",
          )}
        >
          {children}
        </div>
        {/* Bottom fade */}
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8",
            "bg-[linear-gradient(to_top,var(--color-background),transparent)]",
            "fade-in-0 animate-in",
            "group-data-[state=open]/collapsible-content:animate-out",
            "group-data-[state=open]/collapsible-content:fade-out-0",
          )}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}

export const ReasoningBlock = memo(ReasoningBlockImpl);
