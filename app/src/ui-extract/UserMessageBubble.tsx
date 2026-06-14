import { cn } from "./lib/utils";
import type { UserMessage } from "./types";

export interface UserMessageBubbleProps {
  message: UserMessage;
  className?: string;
}

export function UserMessageBubble({ message, className }: UserMessageBubbleProps) {
  return (
    <div
      data-role="user"
      className={cn(
        "fade-in slide-in-from-bottom-1 animate-in",
        "grid auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2",
        "px-2 duration-150",
        "[contain-intrinsic-size:auto_60px] [content-visibility:auto]",
        className,
      )}
    >
      <div className="col-start-2 min-w-0">
        <div className="bg-muted text-foreground rounded-2xl px-4 py-2.5 wrap-break-word">
          <p className="whitespace-pre-wrap leading-6">{message.content}</p>
        </div>
      </div>
    </div>
  );
}
