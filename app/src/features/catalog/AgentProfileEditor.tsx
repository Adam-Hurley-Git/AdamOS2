import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { wsAdapter } from "@/lib/wsAdapter";
import type { AgentProfileRecord } from "../../../../shared/control-plane-schema.ts";

export function AgentProfileEditor({
  profile,
  onClose,
}: {
  profile: AgentProfileRecord | Partial<AgentProfileRecord>;
  onClose: () => void;
}) {
  const isNew = !profile.id;
  const [edited, setEdited] = useState<AgentProfileRecord>({
    id: profile.id || crypto.randomUUID(),
    name: profile.name || "",
    role: profile.role || "worker",
    personalityId: profile.personalityId || "default",
    modelWorkflowPolicyId: profile.modelWorkflowPolicyId || "default",
    contextPolicyId: profile.contextPolicyId || "default",
    workspaceScope: profile.workspaceScope || "full",
    ...profile,
  } as AgentProfileRecord);

  function save() {
    wsAdapter.upsertAgentProfile(edited);
    onClose();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm mt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{isNew ? "Create Agent Profile" : `Edit: ${edited.name}`}</h3>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-6 px-2 text-xs">
          Cancel
        </Button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">Name</label>
          <Input
            value={edited.name}
            onChange={(e) => setEdited({ ...edited, name: e.target.value })}
            className="h-8 mt-1 text-xs"
          />
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">Role</label>
          <Input
            value={edited.role}
            onChange={(e) => setEdited({ ...edited, role: e.target.value })}
            className="h-8 mt-1 text-xs"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">Personality ID</label>
            <Input
              value={edited.personalityId}
              onChange={(e) => setEdited({ ...edited, personalityId: e.target.value })}
              className="h-8 mt-1 text-xs"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">Context Policy ID</label>
            <Input
              value={edited.contextPolicyId}
              onChange={(e) => setEdited({ ...edited, contextPolicyId: e.target.value })}
              className="h-8 mt-1 text-xs"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">Model Policy ID</label>
            <Input
              value={edited.modelWorkflowPolicyId}
              onChange={(e) => setEdited({ ...edited, modelWorkflowPolicyId: e.target.value })}
              className="h-8 mt-1 text-xs"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">Workspace Scope</label>
            <select
              value={edited.workspaceScope}
              onChange={(e) => setEdited({ ...edited, workspaceScope: e.target.value as "full" | "read_only" | "worktree" })}
              className="w-full h-8 mt-1 rounded-md border border-border/60 bg-background px-2 text-xs outline-none"
            >
              <option value="full">Full Access</option>
              <option value="read_only">Read-Only</option>
              <option value="worktree">Worktree Isolated</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button onClick={save} className="h-8 text-xs">Save Profile</Button>
      </div>
    </div>
  );
}
