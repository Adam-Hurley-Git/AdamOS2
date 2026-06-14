import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Model } from "./types";

export interface ModelPickerProps {
  models: Model[];
  value: string;
  onChange: (modelKey: string) => void;
}

export function ModelPicker({ models, value, onChange }: ModelPickerProps) {
  if (models.length === 0) return null;

  return (
    <Select
      value={value}
      onValueChange={(v) => {
        if (v) onChange(v);
      }}
    >
      <SelectTrigger className="h-6 w-auto gap-1 rounded-full border-none bg-transparent px-2 text-xs text-muted-foreground shadow-none hover:bg-muted/60 focus:ring-0 [&>svg]:size-3">
        <SelectValue placeholder="Default model" />
      </SelectTrigger>
      <SelectContent align="start">
        {models.map((m) => (
          <SelectItem key={m.key} value={m.key} className="text-xs">
            {m.name}
            <span className="ml-1.5 text-muted-foreground">{m.provider}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
