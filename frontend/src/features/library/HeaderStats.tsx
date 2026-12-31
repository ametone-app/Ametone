import { useHidden } from "@/app/minimal";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChartNoAxesColumn, X } from "lucide-react";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "my-you-eye";
import { getRecentDays, recentKey, type LibraryItem } from "@/api";
import { useFeature } from "@/app/configStore";
import { isPhoneLibrary } from "@/api/server";
import { useOpensFrom } from "@/app/towardsMiddle";
import { useIsKept, useKeptProgress } from "@/features/offline/keep";
import type { KeptItem } from "@/features/offline/prefs";
import { trackKey } from "@/util/trackKey";
import { fmtTotal } from "./listMeta";
import type { Stat } from "./ListHeader";

interface Props {
  stats: Stat[];
  /** The tracks whose last 30 days the window draws; none, no graph. */
  days?: LibraryItem[];
  keep?: KeptItem;
}

const LINE = "flex h-9 min-w-0 max-w-full items-center gap-1.5 text-sm text-muted";
const CHART = <ChartNoAxesColumn aria-hidden className="size-4 shrink-0 text-primary" />;

/** The line under a list's name (LIB-84): how many tracks and how long. With more to tell it opens a small window with all
 *  numbers and the last 30 days. */
export function HeaderStats({ stats, days, keep }: Props) {
  const [open, setOpen] = useState(false), quiet = useHidden("numbers");
  const { from, press } = useOpensFrom();
  const known = stats.filter((s) => s.value);
  // A list that ends says only that: with the tracks and the length beside it, the line was too long for a phone.
  const own = known.filter((s) => s.inLine), line = own.length ? own : known.filter((s) => s.label === "Tracks" || s.label === "Length");
  const words = line.map((s) => <span key={s.label} className={`whitespace-nowrap ${s.hl ? "text-primary" : ""}`}>{s.words ?? (s.label === "Tracks" ? `${s.value} track${s.value === "1" ? "" : "s"}` : s.value)}</span>)
    .flatMap((w, i) => (i ? [<span key={`d${i}`} aria-hidden>·</span>, w] : [w]));
  const progress = <Progress keep={keep} dot={words.length > 0} />;
  if (quiet) return <Progress keep={keep} dot={false} />;
  // While it loads the line keeps its room, and what is known stands where it will stay.
  if (stats.some((s) => s.waits)) return <div data-list-waits="" className={`${LINE} -ml-1 px-1`}>{words.length > 0 && <>{CHART}{words}</>}</div>;
  if (known.length <= line.length && !days?.length) return <div className={LINE}>{words}{progress}</div>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" data-list-stats="" aria-label="Stats" {...press} className={`${LINE} -ml-1 w-fit cursor-pointer rounded-ui-sm px-1 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring`}>
          {CHART}{words}{progress}
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" {...from} className="max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-0">
        <div className="flex items-center justify-between py-1.5 pl-4 pr-2">
          <span className="text-sm font-semibold">Stats</span>
          <PopoverClose asChild><button type="button" aria-label="Close" className="grid size-9 cursor-pointer place-items-center rounded-ui-sm hover:bg-fg/10 focus-visible:outline-2 focus-visible:outline-ring"><X aria-hidden className="size-4" /></button></PopoverClose>
        </div>
        <dl className="m-0 px-4">
          {known.map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-3 border-t border-fg/10 py-2 text-sm">
              <dt className="text-muted">{s.label}</dt>
              <dd className={`m-0 whitespace-nowrap font-semibold tabular-nums ${s.hl ? "text-primary" : ""}`}>{s.value}</dd>
            </div>
          ))}
        </dl>
        {days && days.length > 0 && <LastDays tracks={days} />}
      </PopoverContent>
    </Popover>
  );
}

/** "182 of 230 downloaded" while a list downloads. */
function Progress({ keep, dot }: { keep?: KeptItem; dot: boolean }) {
  const kind = keep?.kind ?? "track", key = keep?.key ?? "";
  const p = useKeptProgress(kind, key), kept = useIsKept(kind, key);
  if (!keep || !kept || !p || !p.total || p.stored >= p.total) return null;
  return <>{dot && <span aria-hidden>·</span>}<span className="truncate text-primary tabular-nums">{p.stored} of {p.total} downloaded</span></>;
}

/** What was heard of these tracks on each of the last 30 days. Its room is there before the numbers are. */
function LastDays({ tracks }: { tracks: LibraryItem[] }) {
  const can = useFeature("stats-recent") || isPhoneLibrary();
  const { data } = useQuery({ queryKey: recentKey, queryFn: getRecentDays, enabled: can, staleTime: 60_000 });
  const days = useMemo(() => {
    const sums = Array<number>(30).fill(0);
    if (data) for (const t of tracks) for (const [i, s] of data.tracks[trackKey(t)] ?? []) sums[i]! += s;
    return sums;
  }, [data, tracks]);
  if (!can) return null;
  const top = Math.max(...days, 1), total = days.reduce((a, b) => a + b, 0);
  return (
    <div className="border-t border-fg/10 px-4 pb-3 pt-3">
      <div className="mb-2 flex justify-between text-xs text-muted"><span>Last 30 Days</span><span className="tabular-nums">{data ? fmtTotal(total) : ""}</span></div>
      <div data-last-days="" role="img" aria-label={`Listened in the last 30 days: ${fmtTotal(total)}`} className="flex h-14 items-end gap-[3px]">
        {days.map((s, i) => <span key={i} className={`flex-1 rounded-t-[2px] ${s ? "bg-primary" : "bg-fg/15"}`} style={{ height: s ? `${Math.max(8, (s / top) * 100)}%` : 2 }} />)}
      </div>
      <div className="mt-1 flex justify-between text-[0.6875rem] text-muted"><span>30 days ago</span><span>Today</span></div>
    </div>
  );
}
