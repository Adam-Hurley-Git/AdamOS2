import { useState, memo, type FC } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { cn } from "./lib/utils";

// Lightweight markdown renderer — no external dependencies.
// Handles: bold, italic, inline code, fenced code blocks, headers, lists, blockquotes, links.
// react-markdown / remark-gfm are not used here because of Vite 8 ESM compatibility issues.

function useCopyToClipboard(copiedDuration = 3000) {
  const [isCopied, setIsCopied] = useState(false);
  const copyToClipboard = (value: string) => {
    if (!value || typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard.writeText(value).then(
      () => { setIsCopied(true); setTimeout(() => setIsCopied(false), copiedDuration); },
      () => {},
    );
  };
  return { isCopied, copyToClipboard };
}

const CodeBlock: FC<{ language?: string; code: string }> = ({ language, code }) => {
  const { isCopied, copyToClipboard } = useCopyToClipboard();
  return (
    <div className="my-2.5">
      <div className="border-border/50 bg-muted/50 flex items-center justify-between rounded-t-lg border border-b-0 px-3 py-1.5 text-xs">
        <span className="text-muted-foreground font-medium lowercase">{language ?? "text"}</span>
        <button type="button" onClick={() => copyToClipboard(code)} aria-label="Copy code"
          className="text-muted-foreground hover:text-foreground rounded p-0.5 transition-colors">
          {isCopied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
        </button>
      </div>
      <pre className="aui-md-pre border-border/50 bg-muted/30 overflow-x-auto rounded-t-none rounded-b-lg border border-t-0 p-3 text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

// Parse inline markdown (bold, italic, inline code, links) into React nodes
function parseInline(text: string): (string | JSX.Element)[] {
  const result: (string | JSX.Element)[] = [];
  // Regex covers: **bold**, *italic*, `code`, [label](url)
  const re = /(\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) result.push(text.slice(last, m.index));
    if (m[2] !== undefined) result.push(<strong key={m.index}>{m[2]}</strong>);
    else if (m[3] !== undefined) result.push(<em key={m.index}>{m[3]}</em>);
    else if (m[4] !== undefined) result.push(
      <code key={m.index} className="aui-md-inline-code border-border/50 bg-muted/50 rounded-md border px-1.5 py-0.5 font-mono text-[0.85em]">{m[4]}</code>
    );
    else if (m[5] !== undefined) result.push(
      <a key={m.index} href={m[6]} className="text-primary hover:text-primary/80 underline underline-offset-2" target="_blank" rel="noreferrer">{m[5]}</a>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) result.push(text.slice(last));
  return result;
}

function renderMarkdown(content: string): JSX.Element[] {
  const nodes: JSX.Element[] = [];
  const lines = content.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const codeMatch = /^```(\w*)$/.exec(line);
    if (codeMatch) {
      const lang = codeMatch[1] || undefined;
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      nodes.push(<CodeBlock key={i} language={lang} code={codeLines.join("\n")} />);
      i++;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls = [
        "mb-2 scroll-m-20 font-semibold",
        level === 1 ? "text-base" : level === 2 ? "text-sm mt-3" : level === 3 ? "text-sm mt-2.5" : "text-sm mt-2",
      ].join(" ");
      const Tag = `h${level}` as "h1" | "h2" | "h3" | "h4";
      nodes.push(<Tag key={i} className={cls}>{parseInline(text)}</Tag>);
      i++;
      continue;
    }

    // Blockquote
    if (/^>\s/.test(line)) {
      const bqLines: string[] = [];
      while (i < lines.length && /^>\s/.test(lines[i])) {
        bqLines.push(lines[i].replace(/^>\s/, ""));
        i++;
      }
      nodes.push(
        <blockquote key={i} className="border-muted-foreground/30 text-muted-foreground my-2.5 border-s-2 ps-3 italic">
          {bqLines.map((l, j) => <p key={j}>{parseInline(l)}</p>)}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*+]\s/, ""));
        i++;
      }
      nodes.push(
        <ul key={i} className="marker:text-muted-foreground my-2 ms-4 list-disc [&>li]:mt-1">
          {items.map((item, j) => <li key={j} className="leading-normal">{parseInline(item)}</li>)}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ""));
        i++;
      }
      nodes.push(
        <ol key={i} className="marker:text-muted-foreground my-2 ms-4 list-decimal [&>li]:mt-1">
          {items.map((item, j) => <li key={j} className="leading-normal">{parseInline(item)}</li>)}
        </ol>
      );
      continue;
    }

    // GFM Table: header row followed by separator row (|---|---|)
    if (/^\|.*\|/.test(line) && i + 1 < lines.length && /^\|[\s:]*-+[\s:]*/.test(lines[i + 1])) {
      const headerCells = line.split("|").slice(1, -1).map((c) => c.trim());
      const separatorCells = lines[i + 1].split("|").slice(1, -1).map((c) => c.trim());
      const aligns = separatorCells.map((s) => {
        if (s.startsWith(":") && s.endsWith(":")) return "center" as const;
        if (s.endsWith(":")) return "right" as const;
        return "left" as const;
      });
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && /^\|.*\|/.test(lines[i])) {
        bodyRows.push(lines[i].split("|").slice(1, -1).map((c) => c.trim()));
        i++;
      }
      nodes.push(
        <div key={i} className="my-2.5 overflow-x-auto">
          <table className="border-border w-full border-collapse text-sm">
            <thead>
              <tr className="border-border border-b">
                {headerCells.map((cell, ci) => (
                  <th key={ci} className="text-muted-foreground px-3 py-1.5 text-left font-medium" style={{ textAlign: aligns[ci] }}>
                    {parseInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, ri) => (
                <tr key={ri} className="border-border border-b last:border-b-0">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-3 py-1.5" style={{ textAlign: aligns[ci] }}>
                      {parseInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blank line — skip
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !/^(#{1,4}\s|```|[-*+]\s|\d+\.\s|>\s)/.test(lines[i])) {
      paraLines.push(lines[i]);
      i++;
    }
    nodes.push(
      <p key={i} className="aui-md-p my-2.5 leading-normal first:mt-0 last:mb-0">
        {parseInline(paraLines.join(" "))}
      </p>
    );
  }

  return nodes;
}

const MarkdownTextImpl: FC<{ content: string; className?: string }> = ({ content, className }) => (
  <div className={cn("aui-md", className)}>{renderMarkdown(content)}</div>
);

export const MarkdownText = memo(MarkdownTextImpl);
