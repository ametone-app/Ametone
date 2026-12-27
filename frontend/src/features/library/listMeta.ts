import { useOffline } from "@/features/offline/store";
import type { LibraryItem } from "@/api";
import type { Stat } from "./ListHeader";
import { fmtSize } from "@/util/format";

/** "18 h 40 min", "42 min". */
export function fmtTotal(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/** Stat cards of a list header: Tracks, Length, and Size, Plays, Listened when known. With `loading` the cards keep
 *  their places with a dash; `count` is the number of tracks where it is known already. */
export function useListStats(tracks: LibraryItem[], loading = false, count?: number): Stat[] {
  const sizes = useOffline((s) => s.sizes);
  const secs = tracks.reduce((t, it) => t + (it.duration || 0), 0);
  const bytes = tracks.reduce((t, it) => t + (sizes[it.id] ?? 0), 0);
  const plays = tracks.reduce((t, it) => t + (it.play_count || 0), 0);
  const heard = tracks.reduce((t, it) => t + (it.listened || 0), 0);
  if (loading) return ["Tracks", "Length", "Size", "Plays", "Listened"].map((label, i) => ({ label, value: i === 0 && count !== undefined ? String(count) : "–" }));
  return [
    { label: "Tracks", value: String(tracks.length) },
    { label: "Length", value: secs ? fmtTotal(secs) : "" },
    { label: "Size", value: bytes ? fmtSize(bytes) : "" },
    { label: "Plays", value: plays ? String(plays) : "" },
    { label: "Listened", value: heard >= 60 ? fmtTotal(heard) : "" },
  ];
}
