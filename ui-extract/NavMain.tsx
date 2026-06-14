import { useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { cn } from "./lib/utils";
import type { NavItem } from "./types";

interface CollapsibleItemProps {
  item: NavItem;
  activePath?: string;
  onNavigate?: (href: string) => void;
}

function CollapsibleNavItem({ item, activePath, onNavigate }: CollapsibleItemProps) {
  const isChildActive =
    item.children?.some((c) => c.href && c.href === activePath) ?? false;
  const [open, setOpen] = useState(isChildActive);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const resolvedOpen = open || isChildActive;
  const Icon = item.icon;

  return (
    <SidebarMenuItem>
      <Collapsible open={resolvedOpen} onOpenChange={setOpen}>
        <CollapsibleTrigger
          render={
            <SidebarMenuButton
              tooltip={item.title}
              className="h-9 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              {Icon ? <Icon className="size-4 shrink-0" /> : null}
              <span className="flex-1 text-left">{item.title}</span>
              <ChevronRight
                className={cn(
                  "size-3.5 transition-transform duration-200",
                  resolvedOpen && "rotate-90",
                )}
              />
            </SidebarMenuButton>
          }
          className="w-full"
        />
        <CollapsibleContent>
          <SidebarMenuSub
            className={cn(
              "ml-3 border-l border-border/50 pl-2.5 py-0.5",
              item.subnavClassName,
            )}
          >
            {item.children!.map((child) => {
              const childKey = child.key ?? child.href ?? child.title ?? "child";
              const childActive = child.href === activePath;
              const actionPending = pendingKey === childKey;
              const ChildIcon = child.icon;

              return (
                <SidebarMenuSubItem
                  key={childKey}
                  className="group/menu-sub-item flex items-center gap-1"
                >
                  <SidebarMenuSubButton
                    render={
                      <button
                        type="button"
                        onClick={() => child.href && onNavigate?.(child.href)}
                        className="flex w-full min-w-0 items-center gap-2"
                      >
                        {ChildIcon ? <ChildIcon className="size-3.5 shrink-0" /> : null}
                        <span className="block min-w-0 flex-1 truncate">{child.title}</span>
                        {child.badge ? <span className="shrink-0">{child.badge}</span> : null}
                      </button>
                    }
                    className={cn(
                      "h-7 min-w-0 flex-1 rounded-md text-xs transition-colors [&>span]:truncate",
                      childActive
                        ? "text-primary font-medium"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  />
                  {child.onChildDelete ? (
                    <button
                      type="button"
                      aria-label="Delete"
                      disabled={actionPending}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPendingKey(childKey);
                        void Promise.resolve(child.onChildDelete?.()).finally(() => {
                          setPendingKey((cur) => (cur === childKey ? null : cur));
                        });
                      }}
                      data-pending={actionPending || undefined}
                      className={cn(
                        "inline-flex size-6 shrink-0 items-center justify-center rounded-md",
                        "text-destructive/75 hover:text-destructive",
                        "opacity-0 transition-opacity",
                        "group-hover/menu-sub-item:opacity-100",
                        actionPending && "animate-pulse opacity-100",
                      )}
                    >
                      <span className="text-sm leading-none">×</span>
                    </button>
                  ) : null}
                </SidebarMenuSubItem>
              );
            })}
          </SidebarMenuSub>

          {item.footerAction ? (
            <div className="px-6 pb-1 pt-2">
              <SidebarMenuSubButton
                render={
                  <button
                    type="button"
                    onClick={() =>
                      item.footerAction?.href && onNavigate?.(item.footerAction.href)
                    }
                    className="block w-full min-w-0 truncate"
                  >
                    {item.footerAction.title}
                  </button>
                }
                className="h-7 w-full min-w-0 rounded-md border border-border/70 bg-background text-xs font-medium text-foreground hover:bg-accent [&>span]:truncate"
              />
            </div>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  );
}

export interface NavMainProps {
  items: NavItem[];
  activePath?: string;
  onNavigate?: (href: string) => void;
}

export function NavMain({ items, activePath, onNavigate }: NavMainProps) {
  return (
    <div className="space-y-0.5">
      {items.map((item, index) => {
        // Section label
        if (item.isSection && item.label) {
          return (
            <div key={`section-${index}`} className="pt-5 pb-1 first:pt-1">
              <p className="px-3 text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                {item.label}
              </p>
            </div>
          );
        }

        // Collapsible group
        if (item.children?.length && item.title) {
          return (
            <SidebarMenu key={item.title}>
              <CollapsibleNavItem
                item={item}
                activePath={activePath}
                onNavigate={onNavigate}
              />
            </SidebarMenu>
          );
        }

        // Simple link
        if (item.title && item.href) {
          const isActive = activePath === item.href || item.isActive;
          const Icon = item.icon;

          return (
            <SidebarMenu key={item.title}>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={isActive}
                  tooltip={item.title}
                  render={
                    <button
                      type="button"
                      onClick={() => item.href && onNavigate?.(item.href)}
                    />
                  }
                  className={cn(
                    "h-9 rounded-lg px-3 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent",
                  )}
                >
                  {Icon ? (
                    <Icon className={cn("size-4 shrink-0", isActive && "text-primary")} />
                  ) : null}
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          );
        }

        return null;
      })}
    </div>
  );
}
