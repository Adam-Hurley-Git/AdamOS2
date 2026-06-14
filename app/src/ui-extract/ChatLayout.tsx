import { useState, type ReactNode } from "react";
import { PanelRightClose, PanelRightOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { cn } from "./lib/utils";

export interface ChatLayoutProps {
  /** Centre panel content — typically <ThreadView /> */
  threadPanel: ReactNode;
  /** Right panel content — typically <RuntimeInfoPanel /> */
  infoPanel?: ReactNode;
  onNewSession?: () => void;
  defaultRightOpen?: boolean;
  className?: string;
}

export function ChatLayout({
  threadPanel,
  infoPanel,
  onNewSession,
  defaultRightOpen = true,
  className,
}: ChatLayoutProps) {
  const [rightOpen, setRightOpen] = useState(defaultRightOpen);

  return (
    <div className={cn("flex h-[calc(100vh-4rem)] flex-col overflow-hidden", className)}>
      <ResizablePanelGroup orientation="horizontal" className="flex-1 overflow-hidden">

        {/* Centre panel */}
        <ResizablePanel defaultSize={rightOpen ? 78 : 100} minSize={15}>
          <div className="bg-card relative h-full">
            {/* Top-left overlay: new chat */}
            <div className="absolute left-2 top-2 z-10 flex items-center gap-2">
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
            {infoPanel ? (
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
            ) : null}
          </div>
        </ResizablePanel>

        {/* Right panel */}
        {infoPanel && rightOpen ? (
          <>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={22} minSize={5}>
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
