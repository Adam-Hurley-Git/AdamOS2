import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { wsAdapter } from "@/lib/wsAdapter";
import type { ContextPolicyRecord } from "../../../../shared/control-plane-schema.ts";

export function ContextPolicyEditor({
  policy,
  onClose,
}: {
  policy: ContextPolicyRecord | Partial<ContextPolicyRecord>;
  onClose: () => void;
}) {
  const isNew = !policy.id;
  const [edited, setEdited] = useState<ContextPolicyRecord>({
    id: policy.id || crypto.randomUUID(),
    name: policy.name || "",
    includedContextSources: policy.includedContextSources || [],
    compactionPreference: policy.compactionPreference || "auto",
    autoCompaction: policy.autoCompaction ?? true,
    ...policy,
  } as ContextPolicyRecord);

  function save() {
    wsAdapter.upsertContextPolicy(edited);
    onClose();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm mt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{isNew ? "Create Context Policy" : `Edit: ${edited.name}`}</h3>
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
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">Included Sources (JSON array)</label>
          <textarea
            className="w-full mt-1 rounded-md border border-border/60 bg-background p-2 text-xs outline-none"
            rows={2}
            value={JSON.stringify(edited.includedContextSources, null, 2)}
            onChange={(e) => {
              try {
                const parsed = JSON.parse(e.target.value);
                setEdited({ ...edited, includedContextSources: parsed });
              } catch {
                // ignore parsing errors while typing
              }
            }}
          />
        </div>

        <div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={edited.autoCompaction}
              onChange={(e) => setEdited({ ...edited, autoCompaction: e.target.checked })}
            />
            Auto Compaction Enabled
          </label>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button onClick={save} className="h-8 text-xs">Save Policy</Button>
      </div>
    </div>
  );
}
