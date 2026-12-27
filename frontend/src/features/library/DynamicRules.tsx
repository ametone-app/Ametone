import { ChevronDown, Plus, Sparkles } from "lucide-react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "my-you-eye";
import type { LibraryItem, PlaylistFilter, PlaylistSort } from "@/api";
import { limitText, sortText } from "./order";
import { PRESETS, type Preset } from "./presets";
import { AddLine, ChoiceLine, Lines, RuleLine } from "./RuleLines";
import { ruleSentence } from "./rules";

/** What is open in place of the form: a rule (no `i`: a new one), or one of the choices. */
export type RulesPageId = { at: "rule"; i?: number } | { at: "match" } | { at: "sort" } | { at: "limit" };

interface Props {
  items: LibraryItem[];
  filters: PlaylistFilter[];
  onFilters: (f: PlaylistFilter[]) => void;
  sort: PlaylistSort;
  onPreset: (p: Preset) => void;
  onOpen: (p: RulesPageId) => void;
}

/** The dynamic half of the playlist form: its rules as sentences, then the order and the limit. A press opens a line in the
 *  same window (RulesPage). */
export function DynamicRules({ items, filters, onFilters, sort, onPreset, onOpen }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h3 className="m-0 text-sm font-semibold">Rules</h3>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="secondary" size="sm"><Sparkles aria-hidden /> Start From… <ChevronDown aria-hidden /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {PRESETS.map((p) => <DropdownMenuItem key={p.name} onSelect={() => onPreset(p)}>{p.name}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Lines label="Rules">
        <ChoiceLine name="Match" value={sort.match === "any" ? "Any rule" : "All rules"} disabled={filters.length < 2} onClick={() => onOpen({ at: "match" })} />
        {filters.map((f, i) => (
          <RuleLine key={`${i}:${JSON.stringify(f)}`} text={ruleSentence(f)} onClick={() => onOpen({ at: "rule", i })} onRemove={() => onFilters(filters.filter((_, j) => j !== i))} />
        ))}
        <AddLine onClick={() => onOpen({ at: "rule" })}><Plus aria-hidden /> Add Rule</AddLine>
      </Lines>
      <h3 className="m-0 mt-1 text-sm font-semibold">Order</h3>
      <Lines label="Order">
        <ChoiceLine name="Sort by" value={sortText(sort, items)} onClick={() => onOpen({ at: "sort" })} />
        <ChoiceLine name="Limit" value={limitText(sort)} onClick={() => onOpen({ at: "limit" })} />
      </Lines>
    </div>
  );
}
