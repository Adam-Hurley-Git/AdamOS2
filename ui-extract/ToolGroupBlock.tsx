import { useState } from "react";
import { ChevronDownIcon, LoaderIcon } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "./lib/utils";

const ANIMATION_DURATION = 200;

export interface ToolGroupBlockProps {
  count: number;
  isRunning?: boolean;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export function ToolGroupBlock({
  count,
  isRunning = false,
  children,
  defaultOpen = false,
  className,
}: ToolGroupBlockProps) {
  const [open, setOpen] = useState(defaultOpen);
  const label = `${count} tool ${count === 1 ? "call" : "calls"}`;

  return (
    <Collapsible
      data-slot="tool-group-root"
      open={open}
      onOpenChange={setOpen}
      className={cn("group/tool-group-root w-full rounded-lg border py-3", className)}
      style={{ "--animation-duration": `${ANIMATION_DURATION}ms` } as React.CSSProperties}
    >
      <CollapsibleTrigger
        data-slot="tool-group-trigger"
        className="group/trigger flex w-full items-center gap-2 px-4 text-sm transition-colors"
      >
        {isRunning ? <LoaderIcon className="size-4 shrink-0 animate-spin" /> : null}
        <span className="relative inline-block grow text-start leading-none font-medium">
          <span>{label}</span>
          {isRunning ? (
            <span
              aria-hidden
              className="shimmer pointer-events-none absolute inset-0 motion-reduce:animate-none"
            >
              {label}
            </span>
          ) : null}
        </span>
        <ChevronDownIcon
          className={cn(
            "size-4 shrink-0 transition-transform ease-out",
            "duration-(--animation-duration)",
            "group-data-[state=closed]/trigger:-rotate-90",
            "group-data-[state=open]/trigger:rotate-0",
          )}
        />
      </CollapsibleTrigger>

      <CollapsibleContent
        data-slot="tool-group-content"
        className={cn(
          "relative overflow-hidden text-sm outline-none",
          "group/collapsible-content ease-out",
          "data-[state=closed]:animate-collapsible-up",
          "data-[state=open]:animate-collapsible-down",
          "data-[state=closed]:fill-mode-forwards",
          "data-[state=closed]:pointer-events-none",
          "data-[state=open]:duration-(--animation-duration)",
          "data-[state=closed]:duration-(--animation-duration)",
        )}
      >
        <div className="mt-3 flex flex-col gap-2 border-t px-4 pt-3">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
