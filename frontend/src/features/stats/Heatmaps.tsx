import type React from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CalendarHeatmap as Calendar } from "my-you-eye";
import { useIsMobile, useMediaQuery } from "@/util/useMediaQuery";
import { Box } from "./parts";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** The weekday column, as wide as the calendar's. */
const DAY_COL = "1.75rem";
/** On a phone the squares are smaller than the words beside them: smaller gaps, and every second day has its name. */
const useNarrow = () => useMediaQuery("(max-width: 30rem)");

function Legend({ steps }: { steps: { key: string; className?: string; style?: React.CSSProperties }[] }) {
  return (
    <div className="mt-2 flex items-center justify-end gap-1 text-[0.6875rem] text-muted">
      Less {steps.map((c) => <i key={c.key} className={`block size-2.5 rounded-[2px] ${c.className ?? ""}`} style={c.style} />)} More
    </div>
  );
}

/** Whether the element has a width. Without one (the hidden page) the calendar would shrink to one week and show that first. */
function useHasWidth() {
  const ref = useRef<HTMLDivElement>(null), [has, setHas] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => flushSync(() => setHas(el.clientWidth > 0)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, has };
}

/** Minutes on every day of the last year (26 weeks on a phone), listened or studied. Every week has 7 cells; days after today are
 *  empty and have no tooltip. */
export function CalendarHeatmap({ calendar, word = "listened" }: { calendar: [string, number][]; word?: "listened" | "studied" }) {
  const weeks = useIsMobile() ? 26 : 53, narrow = useNarrow(), { ref, has } = useHasWidth();
  return (
    <Box title="Day by Day" note={`Minutes ${word}`}>
      <div ref={ref}>{has && <Calendar
        label={word === "studied" ? "Minutes Studied Every Day" : "Minutes Listened Every Day"} locale="en" values={calendar} weeks={weeks} max={Math.max(1, ...calendar.map(([, m]) => m))}
        valueFormat={(m) => (m ? `${m} min` : word === "studied" ? "No study" : "No listening")}
        fluid minCell={0.25} maxCell={Infinity} gap={narrow ? 0.1875 : 0.25} cellBorder={false} labelSize="2xs" levels={[0, 0.25, 0.5, 0.75, 1]}
        weekdays={narrow ? [1, 3, 5, 0] : "all"} monthLabels="below" startLabel endLabel trailing="empty" legend
      />}</div>
    </Box>
  );
}

const PART = (h: number) => (h >= 5 && h < 12 ? "mornings" : h >= 12 && h < 17 ? "afternoons" : h >= 17 && h < 22 ? "evenings" : "nights");

const mix = (k: number) => `color-mix(in srgb, var(--color-primary) ${Math.round(k * 100)}%, var(--color-secondary))`;

/** Weekday x hour of day, all time: when you listen, or study. */
export function WeekHours({ hours, title = "When You Listen" }: { hours: number[][]; title?: string }) {
  const narrow = useNarrow(), cols = { gridTemplateColumns: `${DAY_COL} repeat(24, minmax(0, 1fr))`, columnGap: narrow ? "0.1875rem" : "0.25rem" };
  const max = Math.max(1, ...hours.flat());
  let best = [0, 0, -1];
  hours.forEach((row, d) => row.forEach((v, h) => v > best[2]! && (best = [d, h, v])));
  const note = best[2]! > 0 ? `${new Date(2024, 0, 1 + best[0]!).toLocaleString("en", { weekday: "long" })} ${PART(best[1]!)} lead` : "Nothing yet";
  return (
    <Box title={title} note={note}>
      <div className="grid min-w-0 items-center" style={{ ...cols, rowGap: cols.columnGap }}>
        {hours.map((row, d) => [
          <span key={`l${d}`} className="flex h-0 items-center text-[0.6875rem] leading-none text-muted">{narrow && d % 2 ? "" : DAYS[d]}</span>,
          ...row.map((v, h) => (
            <i key={`${d}-${h}`} title={`${DAYS[d]} ${String(h).padStart(2, "0")}:00: ${v} min`} className="block aspect-square rounded-[2px]"
              style={{ background: mix(v / max) }} />
          )),
        ])}
      </div>
      {/* Hour marks on the cell edges: 00:00 starts the first column, 24:00 ends the last. */}
      <div className="mt-1.5 grid text-[0.6875rem] text-muted" style={cols}>
        {[0, 6, 12, 18].map((h) => <span key={h} className="whitespace-nowrap" style={{ gridColumn: `${h + 2} / span 3` }}>{String(h).padStart(2, "0")}:00</span>)}
        <span className="whitespace-nowrap text-end" style={{ gridColumn: "23 / span 3" }}>24:00</span>
      </div>
      <Legend steps={[0, 0.25, 0.5, 0.75, 1].map((k) => ({ key: String(k), style: { background: mix(k) } }))} />
    </Box>
  );
}
