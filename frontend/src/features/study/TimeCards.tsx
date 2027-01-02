import { Clock, Flame } from "lucide-react";
import { BarChart, Button, Popover, PopoverContent, PopoverTrigger, ProgressRing } from "my-you-eye";
import { Box, fmtLong } from "@/features/stats/parts";
import { bestHour, streak, today, useStudyLog, week } from "./log";
import { useStudyPrefs } from "./prefs";
import { StepRow } from "./StepRow";
import { useStudy } from "./session";

/** "1 h 15", "45 min", "2 h". */
const short = (min: number) => (min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min / 60} h`);

/** The day against its goal, days in a row and the best hours. */
export function TodayCard() {
  const days = useStudyLog((s) => s.days), goal = useStudyPrefs((s) => s.goal);
  useStudy((s) => Math.floor(s.now / 60_000)); // past midnight it is another day
  const d = today(days), n = streak(days), best = bestHour(days);
  const min = Math.round(d.s / 60), part = Math.min(1, d.s / 60 / goal);
  return (
    <Box
      title="Today"
      right={
        <Popover>
          <PopoverTrigger asChild><Button type="button" variant="ghost" size="sm" aria-label={`Goal ${short(goal)}: change`} className="-my-1 -mr-2 max-w-none">Goal {short(goal)}</Button></PopoverTrigger>
          <PopoverContent side="top" align="end" collisionPadding={12} className="w-72 max-w-[calc(100vw-2rem)]"><StepRow k="goal" label="Daily Goal" show={short} /></PopoverContent>
        </Popover>
      }
    >
      <div className="flex flex-1 items-center gap-5">
        <ProgressRing
          size="lg" className="shrink-0" value={part * 100} label={`${short(min)} of ${short(goal)}, ${d.r} ${d.r === 1 ? "round" : "rounds"}`}
          center={<><b className="text-lg leading-tight tabular-nums">{short(min)}</b><span className="text-xs text-muted">{d.r} {d.r === 1 ? "round" : "rounds"}</span></>}
        />
        <div className="flex min-w-0 flex-col gap-3 text-sm">
          <span className="flex items-center gap-2.5"><Flame aria-hidden className="size-4 shrink-0 text-warning" /><span><b>{n} {n === 1 ? "day" : "days"}</b> in a row</span></span>
          <span className="flex items-center gap-2.5"><Clock aria-hidden className="size-4 shrink-0 text-primary" /><span>{best == null ? "Best hours: not yet known" : <>Best from <b>{best} to {(best + 2) % 24}</b></>}</span></span>
        </div>
      </div>
    </Box>
  );
}

/** This week's days as bars, Monday first. */
export function WeekCard() {
  const days = useStudyLog((s) => s.days);
  const w = week(days), sum = w.reduce((a, d) => a + d.s, 0);
  return (
    <Box title="This Week" right={<b className="text-[0.9375rem] tabular-nums">{fmtLong(sum)}</b>}>
      <BarChart
        bare className="flex-1" categories={w.map((d) => d.day.toLocaleDateString("en", { weekday: "narrow" }))} categoryLabels={w.map((d) => d.day.toLocaleDateString("en", { weekday: "long" }))}
        series={[{ label: "Studied", data: w.map((d) => d.s), token: "primary" }]} current={w.findIndex((d) => d.today)} valueFormat={fmtLong}
      />
    </Box>
  );
}
