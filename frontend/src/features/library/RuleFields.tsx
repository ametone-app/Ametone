import { useMemo } from "react";
import { ChevronDown } from "lucide-react";
import { AutocompleteInput, Button, Input, SegmentedControl } from "my-you-eye";
import type { LibraryItem } from "@/api";
import { Picker } from "@/app/Picker";
import { OptionSelect } from "@/features/download/effects/OptionSelect";
import { fieldSuggest } from "@/features/metadata/suggest";
import { FILTER_OPTIONS, fieldGroups, fieldLabel } from "./filter";
import { newDraft, type RuleDraft } from "./ruleDraft";
import { fieldKind, playlistOps, UNITS, type RuleOp } from "./rules";
import { ValuePicks } from "./ValuePicks";

const YES_NO = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }] as const;

interface Props {
  items: LibraryItem[];
  draft: RuleDraft;
  invalid: boolean;
  onChange: (d: RuleDraft) => void;
}

/** One rule of a playlist: the field, a comparison that fits its kind, and the value. */
export function RuleFields({ items, draft, invalid, onChange }: Props) {
  const { field, op } = draft;
  const kind = fieldKind(field);
  const groups = useMemo(() => fieldGroups(FILTER_OPTIONS, items, true), [items]);
  const suggest = useMemo(() => fieldSuggest(field), [field]);
  const picks = op === "any" || op === "none";
  const set = (part: Partial<RuleDraft>) => onChange({ ...draft, ...part });
  const input = (
    <Input
      size="sm" aria-label={`Value for ${fieldLabel(field)}`} inputMode={kind === "duration" ? "text" : "numeric"} invalid={invalid}
      placeholder={kind === "duration" ? "1 h 30 min" : kind === "date" ? "2" : field === "year" ? "1990" : "10"} value={draft.text} onChange={(e) => set({ text: e.target.value })}
    />
  );
  return (
    <>
      <Picker groups={groups} value={field} onValueChange={(f) => onChange(newDraft(f))} searchPlaceholder="Find a field…">
        <Button type="button" variant="secondary" size="sm" className="w-full justify-between" aria-label={`Field: ${fieldLabel(field)}`}>
          <span className="min-w-0 truncate">{fieldLabel(field)}</span>
          <ChevronDown aria-hidden />
        </Button>
      </Picker>
      {kind === "bool"
        ? <SegmentedControl size="sm" fullWidth aria-label={fieldLabel(field)} options={[...YES_NO]} value={draft.yes} onValueChange={(yes) => set({ yes })} />
        : <OptionSelect className="w-full" label="Comparison" options={playlistOps(field)} value={op ?? ""} onChange={(v) => set({ op: v as RuleOp })} />}
      {picks && <ValuePicks key={field} items={items} field={field} values={draft.values} onChange={(values) => set({ values })} />}
      {kind === "text" && (op === "contains" || op === "not") && (
        <AutocompleteInput size="sm" aria-label={`Value for ${fieldLabel(field)}`} placeholder="Text" value={draft.text} onValueChange={(text) => set({ text })} suggest={suggest} />
      )}
      {(op === "gte" || op === "lte") && input}
      {(op === "within" || op === "not_within") && (
        <div className="flex min-w-0 items-start gap-2">
          <div className="w-16 shrink-0">{input}</div>
          <SegmentedControl size="sm" fullWidth className="min-w-0 flex-1" aria-label="Unit" options={UNITS} value={draft.unit} onValueChange={(unit) => set({ unit })} />
        </div>
      )}
    </>
  );
}
