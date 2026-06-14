import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { wsAdapter } from "@/lib/wsAdapter";
import type { PersonalityRecord } from "../../../../shared/control-plane-schema.ts";

export function PersonalityEditor({
  personality,
  onClose,
}: {
  personality: PersonalityRecord | Partial<PersonalityRecord>;
  onClose: () => void;
}) {
  const isNew = !personality.id;
  const [edited, setEdited] = useState<PersonalityRecord>({
    id: personality.id || crypto.randomUUID(),
    name: personality.name || "",
    description: personality.description || "",
    systemPromptLayers: personality.systemPromptLayers || [],
    ...personality,
  } as PersonalityRecord);

  function save() {
    wsAdapter.upsertPersonality(edited);
    onClose();
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm mt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{isNew ? "Create Personality" : `Edit: ${edited.name}`}</h3>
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
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">Description</label>
          <Input
            value={edited.description}
            onChange={(e) => setEdited({ ...edited, description: e.target.value })}
            className="h-8 mt-1 text-xs"
          />
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">System Prompt Layers (JSON array)</label>
          <textarea
            className="w-full mt-1 rounded-md border border-border/60 bg-background p-2 text-xs outline-none"
            rows={3}
            value={JSON.stringify(edited.systemPromptLayers, null, 2)}
            onChange={(e) => {
              try {
                const parsed = JSON.parse(e.target.value);
                setEdited({ ...edited, systemPromptLayers: parsed });
              } catch {
                // ignore parsing errors while typing
              }
            }}
          />
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button onClick={save} className="h-8 text-xs">Save Personality</Button>
      </div>
    </div>
  );
}
