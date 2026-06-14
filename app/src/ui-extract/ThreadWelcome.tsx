import { cn } from "./lib/utils";

export interface Suggestion {
  title: string;
  description?: string;
  prompt: string;
}

export interface ThreadWelcomeProps {
  suggestions?: Suggestion[];
  onSendSuggestion?: (prompt: string) => void;
  className?: string;
}

export function ThreadWelcome({
  suggestions = [],
  onSendSuggestion,
  className,
}: ThreadWelcomeProps) {
  return (
    <div className={cn("my-auto flex grow flex-col", className)}>
      {/* Greeting */}
      <div className="flex w-full grow flex-col items-center justify-center">
        <div className="flex size-full flex-col justify-center px-4">
          <h1 className="fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-2xl font-semibold duration-200">
            Hello there!
          </h1>
          <p className="fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-muted-foreground text-xl delay-75 duration-200">
            How can I help you today?
          </p>
        </div>
      </div>

      {/* Suggestion cards */}
      {suggestions.length > 0 ? (
        <div className="grid w-full gap-2 pb-4 @md:grid-cols-2">
          {suggestions.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onSendSuggestion?.(s.prompt)}
              className={cn(
                "fade-in slide-in-from-bottom-2 animate-in fill-mode-both",
                "bg-background hover:bg-muted",
                "flex h-auto w-full flex-col items-start gap-1",
                "rounded-3xl border px-4 py-3 text-start text-sm",
                "transition-colors duration-200",
              )}
            >
              <span className="font-medium">{s.title}</span>
              {s.description ? (
                <span className="text-muted-foreground">{s.description}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
