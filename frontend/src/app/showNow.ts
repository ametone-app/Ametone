import { flushSync } from "react-dom";
import type { QueryKey } from "@tanstack/react-query";
import { queryClient } from "./queryClient";

/** Show a change to a cached list at once, save it behind, and put the list back when it is refused (VIS-25).
 *  `save`: its answer, when it has one, becomes the list. `refused`: says so. Rows of tracks: features/library/rows.ts. */
export async function showNow<T>(key: QueryKey, change: (now: T | undefined) => T | undefined, save: () => Promise<T | void>, refused: (e: unknown) => void): Promise<boolean> {
  const before = queryClient.getQueryData<T>(key), next = change(before);
  flushSync(() => queryClient.setQueryData(key, next)); // in the same task as a drop: no flash of the old order
  try {
    const answer = await save();
    if (answer !== undefined) queryClient.setQueryData(key, answer);
    return true;
  } catch (e) {
    queryClient.setQueryData(key, before);
    refused(e);
    return false;
  }
}

/** `list` with the item at `from` moved to `to`. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list], [one] = next.splice(from, 1);
  if (one !== undefined) next.splice(to, 0, one);
  return next;
}
