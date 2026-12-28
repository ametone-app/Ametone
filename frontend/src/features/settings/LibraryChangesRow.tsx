import { SettingsRow } from "my-you-eye";
import type { HotCacheStatus } from "@/api/cache";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const INFO = "Changes such as new titles, playlists and plays wait on the cache's drive and reach the library drive together. A backup made while some wait misses them. Stopping the server writes them all first.";

/** Today's time, or the day and time. */
function when(seconds: number): string {
  const d = new Date(seconds * 1000), today = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return today ? `today, ${time}` : `${d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}, ${time}`;
}

/** What waits for the library drive, what could not be written, and when all was last written (SRV-46). */
export function LibraryChangesRow({ writes: w }: { writes: NonNullable<HotCacheStatus["writes"]> }) {
  const failed = w.failed_files + w.failed_updates, waiting = w.files + w.file_updates - failed;
  const state = [failed && `${failed} failed`, waiting && `${waiting} waiting`].filter(Boolean).join(" · ") || (w.last_flush ? "All written" : "None yet");
  const why = w.failed_updates ? "Some music files did not take their new details. The server tries again." : w.failed_files ? "Some changes could not be written. The server tries again." : "";
  const last = w.last_flush ? `All were last written ${when(w.last_flush)}.` : "Never written so far.";
  return (
    <SettingsRow label={<InfoLabel info={INFO}>Library Changes</InfoLabel>} controlWidth="auto" description={<Desc>{`${why} ${last}`.trim()}</Desc>}>
      <span className={`text-sm tabular-nums ${failed ? "text-danger" : "text-muted"}`}>{state}</span>
    </SettingsRow>
  );
}
