import { useHidden } from "@/app/minimal";
import { useCallback, useMemo, useState } from "react";
import { Checkbox, TagInput } from "my-you-eye";
import type { LibraryItem } from "@/api";
import { facetsFor, isNone } from "./browse/facets";

const SHOWN = 100;
const low = (v: string) => v.trim().toLowerCase();

/** Values of a field, typed or ticked in the library's own list, each with how many tracks have it. What was picked when it
 *  opened stands first; nothing moves while picking. */
export function ValuePicks({ items, field, values, onChange }: { items: LibraryItem[]; field: string; values: string[]; onChange: (v: string[]) => void }) {
  const quiet = useHidden("numbers");
  const [typed, setTyped] = useState("");
  const [round, setRound] = useState(0); // a pick from the list empties the text being typed
  const [first] = useState(() => new Set(values.map(low)));
  const all = useMemo(() => {
    const list = facetsFor(items, field).filter((f) => !isNone(f.value));
    return [...list.filter((f) => first.has(low(f.value))), ...list.filter((f) => !first.has(low(f.value)))];
  }, [items, field, first]);
  const hits = all.filter((f) => low(f.value).includes(low(typed)));
  const picked = new Set(values.map(low));
  const flip = (v: string) => {
    onChange(picked.has(low(v)) ? values.filter((x) => low(x) !== low(v)) : [...values, v]);
    if (typed) { setTyped(""); setRound(round + 1); }
  };
  // The field tells what is being typed by asking for suggestions; the list below shows them instead.
  const listen = useCallback((q: string) => { setTyped(q); return Promise.resolve([]); }, []);
  return (
    <>
      <TagInput
        key={round} size="sm" value={values} onChange={(v) => { onChange(v); setTyped(""); }} suggest={listen} suggestOnEmpty debounceMs={0} commitOnBlur={false} placeholder="Type or pick…"
        normalize={(v) => all.find((f) => low(f.value) === low(v))?.value ?? v.trim()}
      />
      <ul aria-label="Values in the library" className="m-0 flex min-h-11 min-w-0 flex-1 list-none flex-col divide-y divide-border overflow-y-auto overscroll-contain rounded-ui border border-border px-3 py-0">
        {hits.slice(0, SHOWN).map((f) => (
          <li key={f.value}>
            <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-3 text-sm">
              <Checkbox size="sm" checked={picked.has(low(f.value))} onCheckedChange={() => flip(f.value)} aria-label={f.value} />
              <span className="min-w-0 flex-1 truncate">{f.value}</span>
              {!quiet && <span className="shrink-0 text-muted tabular-nums">{f.count}</span>}
            </label>
          </li>
        ))}
        {hits.length > SHOWN && <li className="py-3 text-sm text-muted">Type to find more</li>}
        {!hits.length && <li className="py-3 text-sm text-muted">{typed ? "Nothing in the library matches" : "No track has one yet"}</li>}
      </ul>
    </>
  );
}
