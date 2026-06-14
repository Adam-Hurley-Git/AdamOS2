import { memo, useState, type FC } from "react";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
} from "lucide-react";
import { cn } from "./lib/utils";
import { MarkdownText } from "./MarkdownText";
import { ReasoningBlock } from "./ReasoningBlock";
import { ToolCallBlock } from "./ToolCallBlock";
import { ToolGroupBlock } from "./ToolGroupBlock";
import { StreamingIndicator } from "./StreamingIndicator";
import { MessageStatsStrip } from "./MessageStatsStrip";
import type { AssistantMessage, ContentBlock, ToolCallBlockType } from "./types";

// ---- Action bar ----

const ActionBar: FC<{ plainText: string; onRegenerate?: () => void }> = ({
  plainText,
  onRegenerate,
}) => {
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(plainText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleExportMarkdown = () => {
    const blob = new Blob([plainText], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "response.md";
    a.click();
    URL.revokeObjectURL(url);
    setMenuOpen(false);
  };

  return (
    // Reserves space to prevent layout shift; mirrors original -mb-7.5 min-h-7.5 pattern
    <div className="ms-2 flex items-center -mb-7.5 min-h-7.5 pt-1.5">
      <div className="text-muted-foreground flex gap-1">
        {/* Copy */}
        <button
          type="button"
          onClick={handleCopy}
          title="Copy"
          className="inline-flex size-7 items-center justify-center rounded-md transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
        </button>

        {/* Regenerate */}
        {onRegenerate ? (
          <button
            type="button"
            onClick={onRegenerate}
            title="Regenerate"
            className="inline-flex size-7 items-center justify-center rounded-md transition-colors hover:bg-accent hover:text-foreground"
          >
            <RefreshCwIcon className="size-3.5" />
          </button>
        ) : null}

        {/* More menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            title="More"
            className={cn(
              "inline-flex size-7 items-center justify-center rounded-md transition-colors hover:bg-accent hover:text-foreground",
              menuOpen && "bg-accent",
            )}
          >
            <MoreHorizontalIcon className="size-3.5" />
          </button>
          {menuOpen ? (
            <>
              {/* Backdrop to close on outside click */}
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <div className="bg-popover text-popover-foreground absolute left-0 top-8 z-50 min-w-32 overflow-hidden rounded-md border p-1 shadow-md">
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="hover:bg-accent hover:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none"
                >
                  <DownloadIcon className="size-4" />
                  Export as Markdown
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// ---- Content block renderer ----

function renderBlock(block: ContentBlock, index: number) {
  if (block.type === "text") {
    return <MarkdownText key={index} content={block.text} />;
  }

  if (block.type === "thinking") {
    return (
      <ReasoningBlock key={index}>
        <p className="text-sm">{block.thinking}</p>
      </ReasoningBlock>
    );
  }

  if (block.type === "toolCall") {
    return (
      <ToolCallBlock
        key={(block as ToolCallBlockType).id}
        toolName={(block as ToolCallBlockType).name}
        status={(block as ToolCallBlockType).status}
        args={(block as ToolCallBlockType).arguments}
        result={(block as ToolCallBlockType).result}
        error={(block as ToolCallBlockType).error}
      />
    );
  }

  return null;
}

// ---- Grouped rendering ----
// Groups consecutive tool calls into a ToolGroupBlock when there are 2+.

function renderGroupedBlocks(blocks: ContentBlock[]) {
  const result: React.ReactNode[] = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];

    if (block.type === "toolCall") {
      // Collect consecutive tool calls
      const group: ToolCallBlockType[] = [block as ToolCallBlockType];
      let j = i + 1;
      while (j < blocks.length && blocks[j].type === "toolCall") {
        group.push(blocks[j] as ToolCallBlockType);
        j++;
      }

      if (group.length >= 2) {
        const isRunning = group.some((b) => b.status === "running");
        result.push(
          <ToolGroupBlock key={`group-${i}`} count={group.length} isRunning={isRunning}>
            {group.map((b) => (
              <ToolCallBlock
                key={b.id}
                toolName={b.name}
                status={b.status}
                args={b.arguments}
                result={b.result}
                error={b.error}
              />
            ))}
          </ToolGroupBlock>,
        );
      } else {
        result.push(renderBlock(block, i));
      }

      i = j;
    } else {
      result.push(renderBlock(block, i));
      i++;
    }
  }

  return result;
}

// ---- Main component ----

export interface AssistantMessageBubbleProps {
  message: AssistantMessage;
  onRegenerate?: () => void;
  className?: string;
}

function AssistantMessageBubbleImpl({
  message,
  onRegenerate,
  className,
}: AssistantMessageBubbleProps) {
  const plainText = message.content
    .filter((b): b is { type: "text"; text: string } => b.type === "text")
    .map((b) => b.text)
    .join("\n\n");

  return (
    <div
      data-role="assistant"
      className={cn(
        "fade-in slide-in-from-bottom-1 animate-in relative duration-150",
        "[contain-intrinsic-size:auto_24px] [content-visibility:auto]",
        className,
      )}
    >
      <div className="text-foreground px-2 leading-relaxed wrap-break-word">
        {renderGroupedBlocks(message.content)}
        {message.isStreaming ? <StreamingIndicator /> : null}
        <MessageStatsStrip
          model={message.model}
          provider={message.provider}
          usage={message.usage}
          stopReason={message.stopReason}
        />
      </div>
      <ActionBar plainText={plainText} onRegenerate={onRegenerate} />
    </div>
  );
}

export const AssistantMessageBubble = memo(AssistantMessageBubbleImpl);
