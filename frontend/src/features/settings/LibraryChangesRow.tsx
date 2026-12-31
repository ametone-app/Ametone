import { ChevronDown } from "lucide-react";
import { Button, Popover, PopoverContent, PopoverTrigger, SettingsRow, StatusDot } from "my-you-eye";
import { useOpensFrom } from "@/app/towardsMiddle";
import type { HotCacheStatus } from "@/api/cache";
import { InfoLabel } from "./InfoLabel";

const INFO = "New titles, playlists and plays reach the library drive together. Back up when nothing waits.";

/** What the server's word for a reason says (`writeback.why`). */
const WHY: Record<string, string> = {
  away: "The music drive isn't connected.",
  full: "The music drive is full.",
  denied: "Ametone isn't allowed to write to the music folder.",
  readonly: "The music drive can only be read.",
  drive: "The music drive reports an error.",
};

/** Today's time, or the day and time. */
function when(seconds: number): string {
  const d = new Date(seconds * 1000), today = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return today ? time : `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

const changes = (n: number) => `${n} change${n === 1 ? "" : "s"}`;

/** What waits for the library drive, what could not be written, and when all was last written (SRV-46): a light and one
 *  word, and the rest in a small window. */
export function LibraryChangesRow({ writes: w }: { writes: NonNullable<HotCacheStatus["writes"]> }) {
  const { from, press } = useOpensFrom();
  const failed = w.failed_files + w.failed_updates, waiting = w.files + w.file_updates - failed;
  const word = failed ? "Failed" : waiting ? "Waiting" : "Saved";
  const reason = (w.why && WHY[w.why]) || (w.failed_updates ? "Some music files didn't take their new details." : failed ? "Some changes couldn't be written." : "");
  return (
    <SettingsRow label={<span className="flex min-h-9 items-center"><InfoLabel info={INFO}>Library Changes</InfoLabel></span>} controlWidth="auto" align="center">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="secondary" size="sm" {...press}>
            <StatusDot size="sm" variant={failed ? "danger" : waiting ? "info" : "success"} />{word}<ChevronDown aria-hidden className="size-3.5 text-muted" />
          </Button>
        </PopoverTrigger>
        <PopoverContent side="bottom" {...from} className="w-72 max-w-[calc(100vw-1.5rem)] px-4 py-1">
          <dl data-library-changes="" className="m-0 divide-y divide-fg/10 text-sm">
            <Line name="Last Written" value={w.last_flush ? when(w.last_flush) : "Not Yet"} />
            {waiting > 0 && <Line name="Waiting" value={changes(waiting)} />}
            {failed > 0 && <Line name="Failed" value={changes(failed)} />}
            {reason && (
              <div className="py-2.5">
                <dt className="text-muted">Reason</dt>
                <dd className="m-0 mt-0.5 font-semibold">{reason}</dd>
                <dd className="m-0 mt-0.5 text-muted">Ametone keeps trying.</dd>
              </div>
            )}
          </dl>
        </PopoverContent>
      </Popover>
    </SettingsRow>
  );
}

function Line({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="whitespace-nowrap text-muted">{name}</dt>
      <dd className="m-0 text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
