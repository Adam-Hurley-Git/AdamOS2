import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { wsAdapter } from "@/lib/wsAdapter";
import type { ModelWorkflowPolicy } from "../../../../shared/control-plane-schema.ts";

export function PolicyEditor({
  policy,
  onClose,
}: {
  policy: ModelWorkflowPolicy;
  onClose: () => void;
}) {
  const [edited, setEdited] = useState<ModelWorkflowPolicy>({ ...policy });

  function save() {
    wsAdapter.upsertPolicy(edited);
    onClose();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm mt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Edit Policy: {policy.name}</h3>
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
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">Role Defaults (JSON)</label>
          <textarea
            className="w-full mt-1 rounded-md border border-border/60 bg-background p-2 text-xs outline-none"
            rows={5}
            value={JSON.stringify(edited.roleDefaults, null, 2)}
            onChange={(e) => {
              try {
                const parsed = JSON.parse(e.target.value);
                setEdited({ ...edited, roleDefaults: parsed });
              } catch {
                // ignore parsing errors while typing
              }
            }}
          />
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">Fallback Chain (JSON)</label>
          <textarea
            className="w-full mt-1 rounded-md border border-border/60 bg-background p-2 text-xs outline-none"
            rows={3}
            value={JSON.stringify(edited.fallbackChain, null, 2)}
            onChange={(e) => {
              try {
                const parsed = JSON.parse(e.target.value);
                setEdited({ ...edited, fallbackChain: parsed });
              } catch {
                // ignore parsing errors while typing
              }
            }}
          />
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button onClick={save} className="h-8 text-xs">Save Policy</Button>
      </div>
    </div>
  );
}
