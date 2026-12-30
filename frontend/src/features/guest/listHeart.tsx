import type { HeaderAction } from "@/features/library/HeaderActions";
import { HeartIcon } from "@/features/player/Transport";
import { shortCount } from "@/util/count";

/** A heart for the whole list, with how many gave one on its corner. */
export function listHeart(list: { count: number; mine: boolean } | null | undefined, onSelect: () => void): HeaderAction | null {
  return list ? {
    label: list.mine ? `You hearted this list (${list.count})` : `Heart this list (${list.count})`, short: "Heart", pressed: list.mine, icon: <HeartIcon on={list.mine} />, onSelect,
    badge: list.count > 0 && (
      <span aria-hidden className={`block min-w-4 rounded-full px-1 text-center text-[0.625rem] font-semibold leading-4 tabular-nums ${list.mine ? "bg-primary text-primary-fg" : "bg-surface-opaque text-muted ring-1 ring-border"}`}>{shortCount(list.count)}</span>
    ),
  } : null;
}
