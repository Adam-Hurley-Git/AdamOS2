import { useRef, useEffect, type FC } from "react";
import { ArrowDownIcon } from "lucide-react";
import { cn } from "./lib/utils";
import { ThreadWelcome, type Suggestion } from "./ThreadWelcome";
import { UserMessageBubble } from "./UserMessageBubble";
import { AssistantMessageBubble } from "./AssistantMessageBubble";
import { SessionStatsBar } from "./SessionStatsBar";
import { Composer } from "./Composer";
import type { Message, SessionStats, Model, AssistantMessage } from "./types";

function isLastAssistantInLogicalTurn(messages: Message[], index: number): boolean {
  for (let i = index + 1; i < messages.length; i++) {
    const next = messages[i];
    if (next.role === "user") return true;
    if (next.role === "assistant") return false;
  }
  return true;
}

export interface ThreadViewProps {
  messages?: Message[];
  isStreaming?: boolean;
  stats?: SessionStats | null;
  models?: Model[];
  selectedModel?: string;
  onModelChange?: (key: string) => void;
  suggestions?: Suggestion[];
  onSend?: (message: string) => void;
  onAbort?: () => void;
  onRegenerate?: (messageId: string) => void;
  queuedCount?: number;
  draftValue?: string;
  onDraftValueChange?: (value: string) => void;
  className?: string;
}

export const ThreadView: FC<ThreadViewProps> = ({
  messages = [],
  isStreaming = false,
  stats,
  models = [],
  selectedModel = "",
  onModelChange,
  suggestions = [],
  onSend,
  onAbort,
  onRegenerate,
  queuedCount = 0,
  draftValue,
  onDraftValueChange,
  className,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const isEmpty = messages.length === 0;

  // Scroll to bottom when new streamed content arrives
  useEffect(() => {
    if (isStreaming) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isStreaming]);

  return (
    <div
      className={cn(
        "@container bg-background flex h-full flex-col overflow-hidden",
        className,
      )}
      style={{
        // CSS custom properties consumed by child elements
        ["--thread-max-width" as string]: "44rem",
        ["--composer-radius" as string]: "24px",
        ["--composer-padding" as string]: "10px",
      }}
    >
      {/* Scrollable message area */}
      <div className="relative flex flex-1 flex-col overflow-x-auto overflow-y-scroll scroll-smooth">
        <div className="mx-auto flex w-full max-w-(--thread-max-width) flex-1 flex-col px-4 pt-4">

          {/* Empty state */}
          {isEmpty ? (
            <ThreadWelcome
              suggestions={suggestions}
              onSendSuggestion={onSend}
              className="mb-10 flex-1"
            />
          ) : null}

          {/* Message list */}
          {!isEmpty ? (
            <div className="mb-10 flex flex-col gap-y-8">
              {messages.map((message, index) => {
                if (message.role === "user") {
                  return <UserMessageBubble key={message.id} message={message} />;
                }
                if (message.role === "assistant") {
                  const assistantMessage = message as AssistantMessage;
                  const showStatsStrip =
                    isLastAssistantInLogicalTurn(messages, index) &&
                    (assistantMessage.isStreaming || assistantMessage.usage != null);

                  return (
                    <AssistantMessageBubble
                      key={message.id}
                      message={assistantMessage}
                      showStatsStrip={showStatsStrip}
                      onRegenerate={
                        onRegenerate ? () => onRegenerate(message.id) : undefined
                      }
                    />
                  );
                }
                // toolResult messages are embedded in AssistantMessageBubble blocks —
                // no standalone rendering needed.
                return null;
              })}
              <div ref={bottomRef} />
            </div>
          ) : null}

          {/* Sticky footer: scroll button + composer + stats */}
          <div className="bg-background sticky bottom-0 mt-auto flex flex-col gap-4 overflow-visible rounded-t-[24px] pb-4 md:pb-6">
            {/* Scroll to bottom */}
            <div className="relative flex justify-center">
              <button
                type="button"
                onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
                title="Scroll to bottom"
                className={cn(
                  "dark:border-border dark:bg-background dark:hover:bg-accent",
                  "absolute -top-12 rounded-full border p-4 shadow-sm",
                  "bg-background hover:bg-muted transition-colors",
                )}
              >
                <ArrowDownIcon className="size-4" />
              </button>
            </div>

            <Composer
              onSend={onSend}
              onAbort={onAbort}
              isRunning={isStreaming}
              models={models}
              selectedModel={selectedModel}
              onModelChange={onModelChange}
              queuedCount={queuedCount}
              draftValue={draftValue}
              onDraftValueChange={onDraftValueChange}
            />

            <SessionStatsBar stats={stats} isStreaming={isStreaming} />
          </div>
        </div>
      </div>
    </div>
  );
};
