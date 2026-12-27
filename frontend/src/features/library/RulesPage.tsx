import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { Button, DialogFooter, FormField, Input, SegmentedControl, Separator } from "my-you-eye";
import type { LibraryItem, PlaylistFilter, PlaylistSort } from "@/api";
import { Picker } from "@/app/Picker";
import { plural } from "./batch";
import type { RulesPageId } from "./DynamicRules";
import { dynamicTracks, fieldGroups, fieldLabel, RANDOM, SORT_OPTIONS } from "./filter";
import { directions, firstDir } from "./order";
import { draftOf, newDraft, ruleError, toRule } from "./ruleDraft";
import { RuleFields } from "./RuleFields";

const SORTS = [...SORT_OPTIONS, { value: RANDOM, label: "Random" }];
const LIMITS = [{ value: "none", label: "No Limit" }, { value: "limit", label: "Tracks" }, { value: "minutes", label: "Minutes" }] as const;
type LimitKind = (typeof LIMITS)[number]["value"];
const QUICK: Record<LimitKind, number[]> = { none: [10, 25, 50, 100], limit: [10, 25, 50, 100], minutes: [30, 60, 90, 120] };
const TITLES = { rule: "Rule", match: "Match", sort: "Sort By", limit: "Limit" };

interface Props {
  page: RulesPageId;
  items: LibraryItem[];
  filters: PlaylistFilter[];
  sort: PlaylistSort;
  /** The form's height: the page is as high, or higher when it needs the room, and keeps that while it is used. */
  height: number;
  onBack: () => void;
  onDone: (filters: PlaylistFilter[], sort: PlaylistSort) => void;
}

/** One line of a dynamic playlist, opened in the same window. Nothing changes before Done. */
export function RulesPage({ page, items, filters, sort, height, onBack, onDone }: Props) {
  const at = page.at === "rule" ? page.i : undefined;
  const [draft, setDraft] = useState(() => (at === undefined ? newDraft() : draftOf(filters[at]!)));
  const [match, setMatch] = useState<"all" | "any">(sort.match ?? "all");
  const [field, setField] = useState(sort.field ?? "created_at");
  const [dir, setDir] = useState<"asc" | "desc">(sort.dir === "asc" ? "asc" : "desc");
  const [kind, setKind] = useState<LimitKind>(sort.minutes ? "minutes" : sort.limit ? "limit" : "none");
  const [amount, setAmount] = useState(String(sort.minutes || sort.limit || 25));
  const [error, setError] = useState("");
  const n = /^\d+$/.test(amount.trim()) ? Number(amount) : 0;

  /** The playlist with this page's choice, or null while something is missing. */
  const next = useMemo((): { filters: PlaylistFilter[]; sort: PlaylistSort } | null => {
    switch (page.at) {
      case "rule": {
        const rule = toRule(draft);
        return rule && { filters: at === undefined ? [...filters, rule] : filters.map((f, i) => (i === at ? rule : f)), sort };
      }
      case "match": return { filters, sort: { ...sort, match: match === "any" ? "any" : undefined } };
      case "sort": return { filters, sort: { ...sort, field, dir } };
      case "limit": return kind === "none" || n > 0 ? { filters, sort: { ...sort, limit: kind === "limit" ? n : undefined, minutes: kind === "minutes" ? n : undefined } } : null;
    }
  }, [page.at, at, draft, match, field, dir, kind, n, filters, sort]);
  const count = useMemo(() => dynamicTracks(items, next?.filters ?? filters, next?.sort ?? sort).length, [items, next, filters, sort]);
  const words = directions(field, items);

  let body: ReactNode;
  if (page.at === "rule") {
    body = <RuleFields items={items} draft={draft} invalid={!!error} onChange={(d) => { setDraft(d); setError(""); }} />;
  } else if (page.at === "match") {
    body = (
      <>
        <SegmentedControl<"all" | "any"> size="sm" fullWidth aria-label="Match" options={[{ value: "all", label: "All Rules" }, { value: "any", label: "Any Rule" }]} value={match} onValueChange={setMatch} />
        <p className="m-0 text-sm text-muted">{match === "all" ? "A track is in the playlist when every rule fits it." : "A track is in the playlist when one of the rules fits it."}</p>
      </>
    );
  } else if (page.at === "sort") {
    body = (
      <>
        <Picker groups={fieldGroups(SORTS, items, true)} value={field} onValueChange={(f) => { setField(f); setDir(firstDir(f, items)); }} searchPlaceholder="Find a field…">
          <Button type="button" variant="secondary" size="sm" className="w-full justify-between" aria-label={`Sort by ${field === RANDOM ? "Random" : fieldLabel(field)}`}>
            <span className="min-w-0 truncate">{field === RANDOM ? "Random" : fieldLabel(field)}</span>
            <ChevronDown aria-hidden />
          </Button>
        </Picker>
        {field === RANDOM
          ? <p className="m-0 text-sm text-muted">Shuffled anew every day. With a limit, every day brings other tracks.</p>
          : <SegmentedControl<"asc" | "desc"> size="sm" fullWidth aria-label="Direction" options={[{ value: "desc", label: words[0] }, { value: "asc", label: words[1] }]} value={dir} onValueChange={setDir} />}
      </>
    );
  } else {
    const off = kind === "none";
    const pick = (k: LimitKind) => { setKind(k); setError(""); if (k !== "none") setAmount(k === "minutes" ? "60" : "25"); };
    body = (
      <>
        <SegmentedControl<LimitKind> size="sm" fullWidth aria-label="Limit" options={[...LIMITS]} value={kind} onValueChange={pick} />
        <FormField label={kind === "minutes" ? "Minutes" : "Tracks"}>
          <Input size="sm" inputMode="numeric" disabled={off} aria-label={kind === "minutes" ? "How many minutes" : "How many tracks"} value={off ? "" : amount} invalid={!!error} onChange={(e) => { setAmount(e.target.value); setError(""); }} />
        </FormField>
        <div className="grid grid-cols-4 gap-2">
          {QUICK[kind].map((q) => <Button key={q} type="button" variant="secondary" size="sm" disabled={off} onClick={() => { setAmount(String(q)); setError(""); }}>{q}</Button>)}
        </div>
      </>
    );
  }

  return (
    <form
      className="flex min-w-0 flex-col gap-3" style={{ height: `max(${height}px, min(32rem, 100dvh - 11rem))` }}
      onSubmit={(e) => {
        e.preventDefault();
        if (next) onDone(next.filters, next.sort);
        else setError(page.at === "rule" ? ruleError(draft.field, draft.op) : "A number");
      }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <Button type="button" variant="ghost" size="icon-sm" className="-ml-2 shrink-0" aria-label="Back to the playlist" onClick={onBack}><ArrowLeft aria-hidden /></Button>
        <h3 className="m-0 min-w-0 truncate text-sm font-semibold">{page.at === "rule" && at === undefined ? "New Rule" : TITLES[page.at]}</h3>
      </div>
      {body}
      <Separator className="mt-auto" />
      <DialogFooter className="mt-0 flex-row items-center justify-end">
        {error
          ? <span className="mr-auto text-xs text-danger" role="alert">{error}</span>
          : <span className="mr-auto text-xs text-muted" aria-live="polite">{plural(count)} now</span>}
        <Button type="button" variant="ghost" onClick={onBack}>Cancel</Button>
        <Button type="submit" variant="primary">Done</Button>
      </DialogFooter>
    </form>
  );
}
