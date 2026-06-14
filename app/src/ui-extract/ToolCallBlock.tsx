import { memo, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  LoaderIcon,
  XCircleIcon,
} from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { cn } from "./lib/utils";
import type { ToolCallStatus } from "./types";

const ANIMATION_DURATION = 200;

// ---- Status config ----

const statusConfig: Record<
  ToolCallStatus,
  { icon: React.ElementType; label: string }
> = {
  running: { icon: LoaderIcon, label: "Running task" },
  complete: { icon: CheckIcon, label: "Completed task" },
  error: { icon: XCircleIcon, label: "Failed task" },
  cancelled: { icon: XCircleIcon, label: "Cancelled task" },
};

function formatToolName(name: string): string {
  return name
    .replace(/[_-]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "…";
}

// ---- Root ----

interface RootProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  children: React.ReactNode;
}

function Root({ open, onOpenChange, className, children }: RootProps) {
  return (
    <Collapsible
      data-slot="tool-call-root"
      open={open}
      onOpenChange={onOpenChange}
      className={cn("w-full rounded-lg border py-3", className)}
      style={{ "--animation-duration": `${ANIMATION_DURATION}ms` } as React.CSSProperties}
    >
      {children}
    </Collapsible>
  );
}

// ---- Trigger ----

interface TriggerProps {
  toolName: string;
  status: ToolCallStatus;
}

function Trigger({ toolName, status }: TriggerProps) {
  const { icon: Icon, label } = statusConfig[status];
  const isRunning = status === "running";
  const isCancelled = status === "cancelled";
  const isError = status === "error";
  const displayName = formatToolName(toolName);

  return (
    <CollapsibleTrigger
      data-slot="tool-call-trigger"
      className="group/trigger flex w-full items-center gap-2 px-4 text-sm transition-colors"
    >
      <Icon
        className={cn(
          "size-4 shrink-0",
          isCancelled && "text-muted-foreground",
          isRunning && "animate-spin",
          isError && "text-destructive",
        )}
      />
      <span
        className={cn(
          "relative inline-block grow text-start leading-none",
          isCancelled && "text-muted-foreground line-through",
        )}
      >
        <span>
          {label}: <b>{displayName}</b>
        </span>
        {isRunning ? (
          <span
            aria-hidden
            className="shimmer pointer-events-none absolute inset-0 motion-reduce:animate-none"
          >
            {label}: <b>{displayName}</b>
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
  );
}

// ---- Content ----

function Content({ children }: { children: React.ReactNode }) {
  return (
    <CollapsibleContent
      data-slot="tool-call-content"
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
      <div className="mt-3 flex flex-col gap-2 border-t pt-2">{children}</div>
    </CollapsibleContent>
  );
}

// ---- Args ----

function Args({ argsText, muted }: { argsText?: string; muted?: boolean }) {
  if (!argsText) return null;
  return (
    <div className={cn("px-4", muted && "opacity-60")}>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Input
      </p>
      <pre className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-xs leading-6">
        {truncateText(argsText, 1200)}
      </pre>
    </div>
  );
}

// ---- Result ----

function Result({ result }: { result?: string | null }) {
  if (result == null) return null;
  return (
    <div className="border-t border-dashed px-4 pt-2">
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Output
      </p>
      <pre className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-xs leading-6">
        {truncateText(result, 1400)}
      </pre>
    </div>
  );
}

// ---- Approval ----

function Approval({
  onApprove,
  onDeny,
}: {
  onApprove?: () => void;
  onDeny?: () => void;
}) {
  const [submitted, setSubmitted] = useState(false);

  const respond = (approved: boolean) => {
    if (submitted) return;
    setSubmitted(true);
    if (approved) onApprove?.();
    else onDeny?.();
  };

  return (
    <div className="flex items-center gap-2 border-t border-dashed px-4 pt-2">
      <Button size="sm" onClick={() => respond(true)} disabled={submitted}>
        Allow
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => respond(false)}
        disabled={submitted}
      >
        Deny
      </Button>
    </div>
  );
}

// ---- Main export ----

export interface ToolCallBlockProps {
  toolName: string;
  status?: ToolCallStatus;
  args?: Record<string, unknown> | string;
  result?: string | null;
  error?: string | null;
  requiresApproval?: boolean;
  onApprove?: () => void;
  onDeny?: () => void;
  className?: string;
  showHeader?: boolean;
}

function ToolCallBlockImpl({
  toolName,
  status = "complete",
  args,
  result,
  error,
  requiresApproval = false,
  onApprove,
  onDeny,
  className,
  showHeader = true,
}: ToolCallBlockProps) {
  const isCancelled = status === "cancelled";
  const isRunning = status === "running";
  const [open, setOpen] = useState(requiresApproval || isRunning);

  const argsText =
    typeof args === "string"
      ? args
      : args != null
        ? JSON.stringify(args, null, 2)
        : undefined;

  // During streaming, hide individual tool call headers to avoid clutter
  if (!showHeader) {
    return (
      <div className={cn("w-full rounded-lg border px-4 py-2", isCancelled && "border-muted-foreground/30 bg-muted/30", className)}>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground text-xs font-medium uppercase">
            {formatToolName(toolName)}
          </span>
          {isRunning ? (
            <span className="text-xs text-muted-foreground animate-pulse">Running...</span>
          ) : result ? (
            <span className="text-xs text-muted-foreground">Complete</span>
          ) : null}
        </div>
        {error ? (
          <div className="mt-2">
            <p className="text-xs font-semibold text-muted-foreground">
              {isCancelled ? "Cancelled:" : "Error:"}
            </p>
            <p className="text-xs text-muted-foreground">{error}</p>
          </div>
        ) : result ? (
          <div className="mt-2">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Output</p>
            <pre className="whitespace-pre-wrap rounded bg-muted/40 p-2 text-xs leading-6">
              {truncateText(result, 1400)}
            </pre>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Root
      open={open}
      onOpenChange={setOpen}
      className={cn(isCancelled && "border-muted-foreground/30 bg-muted/30", className)}
    >
      <Trigger toolName={toolName} status={status} />
      <Content>
        {error ? (
          <div className="px-4">
            <p className="font-semibold text-muted-foreground">
              {isCancelled ? "Cancelled reason:" : "Error:"}
            </p>
            <p className="text-muted-foreground">{error}</p>
          </div>
        ) : null}
        <Args argsText={argsText} muted={isCancelled} />
        {requiresApproval ? <Approval onApprove={onApprove} onDeny={onDeny} /> : null}
        {!isCancelled ? <Result result={result} /> : null}
      </Content>
    </Root>
  );
}

export const ToolCallBlock = memo(ToolCallBlockImpl);
