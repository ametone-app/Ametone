// When the capsule comes, goes and says a name, and the order of its open list (docs/spec/notices.md NTC-04, NTC-09).
import { useEffect, useState } from "react";
import type { Going } from "./going";

/** Library Away and a decision say their name once, this long. */
const NAME_MS = 4000;
export const NONE: string[] = [];

/** The order stays while the list is open: what comes stands at its end. */
export function useOrder(now: Going[], open: boolean): Going[] {
  const [order, setOrder] = useState<string[]>(NONE);
  const more = open ? now.filter((g) => !order.includes(g.key)).map((g) => g.key) : NONE;
  if (more.length) setOrder([...order, ...more]);
  else if (!open && order.length) setOrder(NONE);
  return open ? [...now].sort((a, b) => place(order, a) - place(order, b)) : now;
}
const place = (order: string[], g: Going) => { const i = order.indexOf(g.key); return i < 0 ? order.length : i; };

/** True for the first seconds after one of `keys` came; one that went and comes back is new again. */
export function useNamed(keys: string[]): boolean {
  const [said, setSaid] = useState<string[]>(NONE);
  if (said.some((k) => !keys.includes(k))) setSaid(said.filter((k) => keys.includes(k)));
  const all = keys.join(" "), fresh = keys.some((k) => !said.includes(k));
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setSaid(all.split(" ")), NAME_MS);
    return () => clearTimeout(t);
  }, [fresh, all]);
  return fresh;
}

const COME_MS = 3000, GO_MS = 3000;

/** Short work and short breaks do not show: it comes after 3 s and goes 3 s after the last one ended. A decision (`atOnce`)
 *  does not wait. */
export function useSteady(on: boolean, atOnce: boolean): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (on === shown) return;
    const t = setTimeout(() => setShown(on), atOnce ? 0 : on ? COME_MS : GO_MS);
    return () => clearTimeout(t);
  }, [on, shown, atOnce]);
  return shown;
}
