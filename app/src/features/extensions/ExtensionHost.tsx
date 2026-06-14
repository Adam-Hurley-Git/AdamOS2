import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BellRing, PanelBottom, SquarePen, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { wsAdapter } from "@/lib/wsAdapter";
import { useExtensionStore } from "@/store/extensionStore";

interface ExtensionHostProps {
  sessionPath: string | null;
}

export function ExtensionHost({ sessionPath }: ExtensionHostProps) {
  const state = useExtensionStore((store) =>
    sessionPath ? store.sessionStates[sessionPath] : undefined,
  );
  const clearPendingRequest = useExtensionStore((store) => store.clearPendingRequest);
  const dismissNotification = useExtensionStore((store) => store.dismissNotification);
  const pendingRequest = state?.pendingRequest;
  const widgets = state?.widgets ?? [];
  const statuses = useMemo(
    () => Object.entries(state?.statuses ?? {}).sort(([left], [right]) => left.localeCompare(right)),
    [state?.statuses],
  );
  const notifications = state?.notifications.slice(0, 4) ?? [];
  const unsupportedActions = state?.unsupportedActions.slice(0, 3) ?? [];

  const [inputValue, setInputValue] = useState("");
  const [selectedValue, setSelectedValue] = useState("");

  useEffect(() => {
    if (!pendingRequest) {
      setInputValue("");
      setSelectedValue("");
      return;
    }

    if (pendingRequest.method === "select") {
      setSelectedValue(pendingRequest.options[0] ?? "");
      return;
    }

    if (pendingRequest.method === "editor") {
      setInputValue(pendingRequest.prefill ?? "");
      return;
    }

    setInputValue("");
  }, [pendingRequest?.id, pendingRequest]);

  if (!sessionPath) {
    return null;
  }
  const activeSessionPath = sessionPath;

  function sendAndClose(response: { id: string; value: string } | { id: string; confirmed: boolean } | { id: string; cancelled: true }) {
    wsAdapter.sendExtensionUiResponse(activeSessionPath, response);
    clearPendingRequest(activeSessionPath, response.id);
  }

  function cancelPending() {
    if (!pendingRequest) {
      return;
    }
    sendAndClose({ id: pendingRequest.id, cancelled: true });
  }

  const hasSessionChrome =
    Boolean(state?.title) || statuses.length > 0 || widgets.length > 0 || unsupportedActions.length > 0;

  return (
    <>
      {notifications.length > 0 ? (
        <div className="pointer-events-none fixed right-4 top-4 z-[65] flex max-w-md flex-col gap-2">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className="pointer-events-auto rounded-2xl border border-border/70 bg-background/95 px-4 py-3 shadow-lg backdrop-blur"
            >
              <div className="flex items-start gap-3">
                <BellRing
                  className={`mt-0.5 size-4 shrink-0 ${
                    notification.level === "error"
                      ? "text-red-500"
                      : notification.level === "warning"
                        ? "text-amber-500"
                        : "text-primary"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium capitalize">{notification.level}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                    {notification.message}
                  </p>
                </div>
                <button
                  type="button"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                  onClick={() => dismissNotification(activeSessionPath, notification.id)}
                  aria-label="Dismiss notification"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {hasSessionChrome ? (
        <div className="fixed bottom-4 left-4 z-[55] w-full max-w-sm rounded-3xl border border-border/70 bg-background/95 shadow-lg backdrop-blur">
          <div className="border-b border-border/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <SquarePen className="size-4 text-primary" />
              <p className="text-sm font-semibold">
                {state?.title?.trim() || "Extension host"}
              </p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Browser-safe extension status, widgets, and degraded TUI notices.
            </p>
          </div>

          <div className="space-y-4 px-4 py-3">
            {statuses.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Status
                </p>
                <div className="flex flex-wrap gap-2">
                  {statuses.map(([key, value]) => (
                    <Badge key={key} variant="secondary" className="rounded-full px-2.5 py-1 text-[11px]">
                      {key}: {value}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}

            {widgets.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Widgets
                </p>
                <div className="space-y-2">
                  {widgets.map((widget) => (
                    <div key={widget.key} className="rounded-2xl border border-border/70 bg-muted/35 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">{widget.key}</p>
                        <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                          {widget.placement === "belowEditor" ? "Below editor" : "Above editor"}
                        </Badge>
                      </div>
                      <pre className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">
                        {widget.lines.join("\n")}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {unsupportedActions.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Degraded
                </p>
                <div className="space-y-2">
                  {unsupportedActions.map((action) => (
                    <div key={action.id} className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-3">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                        <div>
                          <p className="text-sm font-medium">{action.method}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{action.message}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <Sheet open={Boolean(pendingRequest)} onOpenChange={(open) => (!open ? cancelPending() : undefined)}>
        <SheetContent side="bottom" className="mx-auto h-auto max-h-[85vh] w-full max-w-2xl rounded-t-3xl border">
          {pendingRequest ? (
            <>
              <SheetHeader className="px-0 pt-0">
                <div className="flex items-center gap-2">
                  <PanelBottom className="size-4 text-primary" />
                  <SheetTitle>{pendingRequest.title}</SheetTitle>
                </div>
                <SheetDescription>
                  Browser-hosted extension interaction for the active Pi session.
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4 px-0 pb-2">
                {pendingRequest.method === "confirm" ? (
                  <div className="space-y-4">
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {pendingRequest.message}
                    </p>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={cancelPending}>
                        Cancel
                      </Button>
                      <Button onClick={() => sendAndClose({ id: pendingRequest.id, confirmed: true })}>
                        Confirm
                      </Button>
                    </div>
                  </div>
                ) : null}

                {pendingRequest.method === "select" ? (
                  <div className="space-y-4">
                    <div className="grid gap-2 sm:grid-cols-2">
                      {pendingRequest.options.map((option) => {
                        const active = selectedValue === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setSelectedValue(option)}
                            className={`rounded-2xl border px-4 py-3 text-left text-sm transition-colors ${
                              active
                                ? "border-primary/50 bg-primary/10 text-foreground"
                                : "border-border/70 bg-background hover:border-primary/30 hover:bg-muted/40"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={cancelPending}>
                        Cancel
                      </Button>
                      <Button
                        onClick={() =>
                          selectedValue
                            ? sendAndClose({ id: pendingRequest.id, value: selectedValue })
                            : undefined
                        }
                        disabled={!selectedValue}
                      >
                        Submit
                      </Button>
                    </div>
                  </div>
                ) : null}

                {pendingRequest.method === "input" ? (
                  <div className="space-y-4">
                    <Input
                      value={inputValue}
                      placeholder={pendingRequest.placeholder ?? "Enter a value"}
                      onChange={(event) => setInputValue(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          sendAndClose({ id: pendingRequest.id, value: inputValue });
                        }
                      }}
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={cancelPending}>
                        Cancel
                      </Button>
                      <Button onClick={() => sendAndClose({ id: pendingRequest.id, value: inputValue })}>
                        Submit
                      </Button>
                    </div>
                  </div>
                ) : null}

                {pendingRequest.method === "editor" ? (
                  <div className="space-y-4">
                    <textarea
                      value={inputValue}
                      onChange={(event) => setInputValue(event.target.value)}
                      rows={10}
                      className="min-h-52 w-full rounded-2xl border border-border/70 bg-background px-3 py-2 text-sm outline-none focus:border-primary/40"
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={cancelPending}>
                        Cancel
                      </Button>
                      <Button onClick={() => sendAndClose({ id: pendingRequest.id, value: inputValue })}>
                        Submit
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
