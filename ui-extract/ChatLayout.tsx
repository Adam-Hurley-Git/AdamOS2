import { useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "./lib/utils";
import type { Runtime } from "./types";

export interface ChatLayoutProps {
  /** Left panel content — typically <SessionPanel /> */
  sessionPanel: ReactNode;
  /** Centre panel content — typically <ThreadView /> */
  threadPanel: ReactNode;
  /** Right panel content — typically <RuntimeInfoPanel /> */
  infoPanel: ReactNode;
  /** Runtimes to show in the left-panel header select */
  runtimes?: Runtime[];
  activeRuntimeId?: string;
  onRuntimeChange?: (id: string) => void;
  onNewSession?: () => void;
  defaultLeftOpen?: boolean;
  defaultRightOpen?: boolean;
  className?: string;
}

export function ChatLayout({
  sessionPanel,
  threadPanel,
  infoPanel,
  runtimes = [],
  activeRuntimeId,
  onRuntimeChange,
  onNewSession,
  defaultLeftOpen = true,
  defaultRightOpen = true,
  className,
}: ChatLayoutProps) {
  const [leftOpen, setLeftOpen] = useState(defaultLeftOpen);
  const [rightOpen, setRightOpen] = useState(defaultRightOpen);

  const activeRuntime = runtimes.find((r) => r.id === activeRuntimeId) ?? runtimes[0];

  return (
    <div className={cn("flex h-[calc(100vh-4rem)] flex-col overflow-hidden", className)}>
      <ResizablePanelGroup direction="horizontal" className="flex-1 overflow-hidden">

        {/* Left panel */}
        {leftOpen ? (
          <>
            <ResizablePanel defaultSize={22} minSize={16}>
              <div className="bg-card flex h-full flex-col border-r">

                {/* Left header: runtime select + model badge + close */}
                <div className="space-y-2 border-b px-3 py-2.5">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 space-y-2">
                      {runtimes.length > 0 ? (
                        <Select value={activeRuntimeId} onValueChange={onRuntimeChange}>
                          <SelectTrigger className="h-8 w-full rounded-xl text-xs">
                            <SelectValue placeholder="Choose runtime" />
                          </SelectTrigger>
                          <SelectContent>
                            {runtimes.map((r) => (
                              <SelectItem key={r.id} value={r.id} className="text-xs">
                                {r.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : null}

                      {activeRuntime ? (
                        <div className="flex items-center gap-1.5">
                          {activeRuntime.model ? (
                            <Badge variant="secondary" className="h-5 rounded-full px-2 text-xs">
                              {activeRuntime.model}
                            </Badge>
                          ) : null}
                          {activeRuntime.provider ? (
                            <span className="text-muted-foreground truncate text-xs">
                              {activeRuntime.provider}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="mt-0.5 size-7 shrink-0"
                      onClick={() => setLeftOpen(false)}
                      title="Hide session list"
                    >
                      <PanelLeftClose className="size-4" />
                    </Button>
                  </div>
                </div>

                <ScrollArea className="flex-1 px-2 py-2">
                  {sessionPanel}
                </ScrollArea>
              </div>
            </ResizablePanel>
            <ResizableHandle withHandle />
          </>
        ) : null}

        {/* Centre panel */}
        <ResizablePanel defaultSize={leftOpen ? (rightOpen ? 58 : 78) : 80} minSize={40}>
          <div className="bg-card relative h-full">
            {/* Top-left overlay: panel-open + new chat */}
            <div className="absolute left-2 top-2 z-10 flex items-center gap-2">
              {!leftOpen ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-foreground size-7"
                  onClick={() => setLeftOpen(true)}
                  title="Show session list"
                >
                  <PanelLeftOpen className="size-4" />
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 rounded-full px-3 text-xs"
                onClick={onNewSession}
                title="New chat"
              >
                <Plus className="size-3.5" />
                New chat
              </Button>
            </div>

            {/* Thread content fills the panel */}
            {threadPanel}

            {/* Top-right overlay: toggle right panel */}
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground absolute right-2 top-2 z-10 size-7"
              onClick={() => setRightOpen((v) => !v)}
              title={rightOpen ? "Collapse info panel" : "Expand info panel"}
            >
              {rightOpen ? (
                <PanelRightClose className="size-4" />
              ) : (
                <PanelRightOpen className="size-4" />
              )}
            </Button>
          </div>
        </ResizablePanel>

        {/* Right panel */}
        {rightOpen ? (
          <>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={20} minSize={14} maxSize={32}>
              <div className="bg-card h-full border-l">
                {infoPanel}
              </div>
            </ResizablePanel>
          </>
        ) : null}
      </ResizablePanelGroup>
    </div>
  );
}
