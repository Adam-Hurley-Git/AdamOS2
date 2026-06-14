import { useState } from "react";
import { Button } from "@/components/ui/button";
import { wsAdapter } from "@/lib/wsAdapter";
import { useCatalogStore } from "@/store/catalogStore";
import { useProviderStore } from "@/store/providerStore";
import type { SessionAssignmentSummary, PiSession } from "../../../../shared/control-plane-schema.ts";

export function SessionAssignmentDialog({
  session,
  onClose,
}: {
  session: PiSession;
  onClose: () => void;
}) {
  const catalog = useCatalogStore((state) => state.snapshot);
  const policies = useProviderStore((state) => state.policies);

  const [assignments, setAssignments] = useState<SessionAssignmentSummary>({
    personalityId: session.assignments?.personalityId || "",
    contextPolicyId: session.assignments?.contextPolicyId || "",
    modelWorkflowPolicyId: session.assignments?.modelWorkflowPolicyId || "",
  });

  function save() {
    wsAdapter.assignSession(session.path, assignments);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card p-6 shadow-lg">
        <h2 className="text-lg font-semibold tracking-tight">Session Assignments</h2>
        <p className="text-sm text-muted-foreground mt-1">Configure policies for this session.</p>

        <div className="mt-6 space-y-4">
          <div>
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">Personality</label>
            <select
              value={assignments.personalityId}
              onChange={(e) => setAssignments({ ...assignments, personalityId: e.target.value })}
              className="w-full h-8 mt-1 rounded-md border border-border/60 bg-background px-2 text-xs outline-none"
            >
              <option value="">None (Use default)</option>
              {catalog?.personalities.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">Context Policy</label>
            <select
              value={assignments.contextPolicyId}
              onChange={(e) => setAssignments({ ...assignments, contextPolicyId: e.target.value })}
              className="w-full h-8 mt-1 rounded-md border border-border/60 bg-background px-2 text-xs outline-none"
            >
              <option value="">None (Use default)</option>
              {catalog?.contextPolicies.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">Model Workflow Policy</label>
            <select
              value={assignments.modelWorkflowPolicyId}
              onChange={(e) => setAssignments({ ...assignments, modelWorkflowPolicyId: e.target.value })}
              className="w-full h-8 mt-1 rounded-md border border-border/60 bg-background px-2 text-xs outline-none"
            >
              <option value="">None (Use default)</option>
              {policies.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} className="h-8 text-xs">Cancel</Button>
          <Button onClick={save} className="h-8 text-xs">Save</Button>
        </div>
      </div>
    </div>
  );
}
