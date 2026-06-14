import { useState } from "react";
import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrchestrationStore } from "@/store/orchestrationStore";
import { wsAdapter } from "@/lib/wsAdapter";

export function PendingDecisionsDialog() {
  const runs = useOrchestrationStore((state) => state.runs);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Find the first run that has a pending decision
  const runWithDecision = runs.find((run) => run.decisions && run.decisions.length > 0);
  const decision = runWithDecision?.decisions?.[0];

  if (!runWithDecision || !decision) return null;

  function handleSubmit() {
    if (!runWithDecision || !decision) return;
    const answer = answers[decision.id] || "";
    wsAdapter.answerDecision(runWithDecision.runId, decision.id, answer);
    
    // Optimistically clear the answer state
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[decision.id];
      return next;
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card p-6 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Agent Needs Input</h2>
            <p className="text-sm text-muted-foreground">Run: {runWithDecision.role}</p>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-muted/40 p-4 text-sm text-foreground/90">
            {decision.prompt}
          </div>

          {decision.options && decision.options.length > 0 ? (
            <div className="flex flex-col gap-2">
              {decision.options.map((opt) => (
                <Button
                  key={opt}
                  variant="outline"
                  className="justify-start text-left h-auto py-2 px-3"
                  onClick={() => {
                    wsAdapter.answerDecision(runWithDecision.runId, decision.id, opt);
                  }}
                >
                  {opt}
                </Button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <Input
                placeholder="Type your answer..."
                value={answers[decision.id] || ""}
                onChange={(e) =>
                  setAnswers({ ...answers, [decision.id]: e.target.value })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSubmit();
                }}
              />
              <Button onClick={handleSubmit}>Submit</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
