import { usePlayer } from "@/stores/playerStore";
import type { LibraryItem } from "@/api";
import { trackKey } from "@/util/trackKey";

/** The track that follows by itself; null when it is not known yet. */
export function nextTrack(): LibraryItem | null {
  const { queue, list, order, pos, repeat, shuffle, track, sleep } = usePlayer.getState();
  if (!track || sleep === "eot") return null;
  if (repeat === "one") return track;
  if (queue[0]) return queue[0].track;
  const at = order[pos + 1] ?? (repeat === "all" && !shuffle ? order[0] : undefined);
  return (at === undefined ? undefined : list[at]) ?? null;
}

/** Its key, so the others can load it ahead. */
export function nextKey(): string | null {
  const next = nextTrack();
  return next && trackKey(next);
}
