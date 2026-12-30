import { usePlayer } from "@/stores/playerStore";
import { trackKey } from "@/util/trackKey";

/** The track that follows by itself, so the others can load it ahead; null when it is not known yet. */
export function nextKey(): string | null {
  const { queue, list, order, pos, repeat, shuffle, track, sleep } = usePlayer.getState();
  if (!track || sleep === "eot") return null;
  if (repeat === "one") return trackKey(track);
  if (queue[0]) return trackKey(queue[0].track);
  const at = order[pos + 1] ?? (repeat === "all" && !shuffle ? order[0] : undefined);
  const next = at === undefined ? undefined : list[at];
  return next ? trackKey(next) : null;
}
