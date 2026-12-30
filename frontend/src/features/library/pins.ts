import { useQuery } from "@tanstack/react-query";
import { getPins, pinsKey, putPins, type Pin } from "@/api";
import { queryClient } from "@/app/queryClient";
import { moved, showNow } from "@/app/showNow";
import { toastFail } from "@/app/toastFail";

export const samePin = (a: Pin, b: Pin) => a.field === b.field && a.value === b.value;

/** The pinned Browse groups (server-side, the same on every device). */
const NONE: Pin[] = [];
export function usePins(): Pin[] {
  return useQuery({ queryKey: pinsKey, queryFn: getPins }).data?.items ?? NONE;
}

export function useIsPinned(field: string, value: string): boolean {
  return usePins().some((p) => samePin(p, { field, value }));
}

/** Called with the new list just before it is shown: Browse notes where its cards stand, to glide them from there. */
export const beforePins = new Set<(next: Pin[]) => void>();

/** Save a new pin list (shown at once, put back if the server refuses). */
export async function savePins(next: Pin[]) {
  const before = current();
  beforePins.forEach((f) => f(next));
  await showNow<{ items: Pin[] }>(pinsKey, () => ({ items: next }), () => putPins(next), (e) => {
    beforePins.forEach((f) => f(before));
    toastFail("Could not change the pins", "Pins failed", e);
  });
}

const current = () => queryClient.getQueryData<{ items: Pin[] }>(pinsKey)?.items ?? [];

export const isPinned = (pin: Pin) => current().some((p) => samePin(p, pin));

export function togglePin(pin: Pin) {
  const items = current();
  void savePins(items.some((p) => samePin(p, pin)) ? items.filter((p) => !samePin(p, pin)) : [...items, pin]);
}

export function movePin(from: number, to: number) {
  void savePins(moved(current(), from, to));
}
