import { BellIcon, SearchIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "./lib/utils";

export interface SiteHeaderProps {
  onSearch?: (query: string) => void;
  userName?: string;
  userEmail?: string;
  userInitials?: string;
  notificationCount?: number;
  onNotificationsClick?: () => void;
  onSettingsClick?: () => void;
  onSignOutClick?: () => void;
  className?: string;
}

export function SiteHeader({
  onSearch,
  userName = "Adam Hurley",
  userEmail = "",
  userInitials = "AH",
  notificationCount = 0,
  onNotificationsClick,
  onSettingsClick,
  onSignOutClick,
  className,
}: SiteHeaderProps) {
  return (
    <header
      className={cn(
        "bg-background/95 supports-[backdrop-filter]:bg-background/60",
        "flex h-14 items-center gap-3 border-b px-4 backdrop-blur",
        className,
      )}
    >
      <SidebarTrigger className="-ml-1" />

      {/* Search */}
      <div className="relative flex-1 max-w-sm">
        <SearchIcon className="text-muted-foreground absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />
        <input
          type="search"
          placeholder="Search…"
          onChange={(e) => onSearch?.(e.target.value)}
          className={cn(
            "border-border bg-muted/50 placeholder:text-muted-foreground",
            "h-8 w-full rounded-lg border py-1.5 pl-8 pr-3 text-sm",
            "focus:outline-none focus:ring-1 focus:ring-ring",
          )}
        />
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        {/* Notifications bell */}
        <Button
          variant="ghost"
          size="icon"
          className="relative size-8"
          onClick={onNotificationsClick}
          aria-label="Notifications"
        >
          <BellIcon className="size-4" />
          {notificationCount > 0 ? (
            <span
              aria-label={`${notificationCount} notifications`}
              className="absolute right-1 top-1 size-2 rounded-full bg-red-500"
            />
          ) : null}
        </Button>

        {/* User avatar + dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative size-8 rounded-full p-0" aria-label="User menu">
              <Avatar className="size-7">
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-0.5">
                <p className="text-sm font-medium leading-none">{userName}</p>
                {userEmail ? (
                  <p className="text-muted-foreground text-xs leading-none">{userEmail}</p>
                ) : null}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {onSettingsClick ? (
              <DropdownMenuItem onClick={onSettingsClick}>Settings</DropdownMenuItem>
            ) : null}
            {onSignOutClick ? (
              <DropdownMenuItem onClick={onSignOutClick} className="text-destructive">
                Sign out
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
