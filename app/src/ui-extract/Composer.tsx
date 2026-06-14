import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpIcon, PaperclipIcon, SquareIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "./lib/utils";
import { ModelPicker } from "./ModelPicker";
import type { Model } from "./types";

export interface ComposerProps {
  onSend?: (message: string) => void;
  onAbort?: () => void;
  isRunning?: boolean;
  models?: Model[];
  selectedModel?: string;
  onModelChange?: (key: string) => void;
  queuedCount?: number;
  placeholder?: string;
  draftValue?: string;
  onDraftValueChange?: (value: string) => void;
  className?: string;
}

export function Composer({
  onSend,
  onAbort,
  isRunning = false,
  models = [],
  selectedModel = "",
  onModelChange,
  queuedCount = 0,
  placeholder = "Send a message...",
  draftValue,
  onDraftValueChange,
  className,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (draftValue !== undefined && draftValue !== value) {
      setValue(draftValue);
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`;
      }
    }
  }, [draftValue, value]);

  const canSend = value.trim().length > 0;

  const handleSend = () => {
    const msg = value.trim();
    if (!msg) return;
    onSend?.(msg);
    setValue("");
    onDraftValueChange?.("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    onDraftValueChange?.(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  };

  return (
    <div className={cn("relative flex w-full flex-col", className)}>
      <div
        data-slot="composer-shell"
        className="bg-background focus-within:border-ring/75 focus-within:ring-ring/20 flex w-full flex-col gap-2 rounded-[24px] border p-[10px] transition-shadow focus-within:ring-2"
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          autoFocus
          aria-label="Message input"
          className="placeholder:text-muted-foreground/80 max-h-32 min-h-10 w-full resize-none bg-transparent px-1.5 py-1 text-sm outline-none"
        />

        {/* Action bar */}
        <div className="relative flex items-center justify-between">
          {/* Left side: attachment + model picker + queue badge */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Attach file"
              className="text-muted-foreground hover:text-foreground inline-flex size-8 items-center justify-center rounded-full transition-colors hover:bg-muted/60"
            >
              <PaperclipIcon className="size-4" />
            </button>

            {models.length > 0 && onModelChange ? (
              <ModelPicker models={models} value={selectedModel} onChange={onModelChange} />
            ) : null}

            {isRunning && queuedCount > 0 ? (
              <Badge variant="secondary" className="h-6 rounded-full px-2 text-[11px]">
                {queuedCount} queued
              </Badge>
            ) : null}
          </div>

          {/* Right side: send / abort */}
          <div className="flex items-center gap-2">
            {/* Send (or Queue while running) */}
            {canSend ? (
              <button
                type="button"
                onClick={handleSend}
                title={isRunning ? "Queue message" : "Send message"}
                aria-label={isRunning ? "Queue message" : "Send message"}
                className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex size-8 items-center justify-center rounded-full transition-colors"
              >
                <ArrowUpIcon className="size-4" />
              </button>
            ) : null}

            {/* Abort */}
            {isRunning ? (
              <button
                type="button"
                onClick={onAbort}
                title="Stop generating"
                aria-label="Stop generating"
                className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex size-8 items-center justify-center rounded-full transition-colors"
              >
                <SquareIcon className="size-3 fill-current" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
