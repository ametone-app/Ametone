// "Something changed on the server" (LIB-82): the lists it names are asked for again, once this page is seen and still.
import { queryClient } from "@/app/queryClient";
import { writesQuiet } from "@/api/writes";

const LISTS = ["library", "playlists", "pins", "facets", "repairs"] as const;
type List = (typeof LISTS)[number];

const QUIET_MS = 1000; // after a change of its own, so what it shows already is not put back
const AGAIN_MS = 400;

const due = new Set<List>();
let timer: ReturnType<typeof setTimeout> | undefined;
let held = false; // a finger or button is down: a row may be on its way

function ask() {
  timer = undefined;
  if (!due.size || document.hidden) return; // asked when the page is seen again
  if (held || !writesQuiet(QUIET_MS)) return void (timer = setTimeout(ask, AGAIN_MS));
  const now = [...due];
  due.clear();
  for (const list of now) {
    // full-refetch: changed on another device: the library is asked for as changes, the others are short lists.
    void queryClient.invalidateQueries({ queryKey: [list], exact: list === "library" });
    if (list === "library") void queryClient.invalidateQueries({ queryKey: ["trash"] });
  }
}

const soon = () => { if (timer === undefined) timer = setTimeout(ask, 0); };

/** The server says that these lists changed; one a newer server knows and this page does not is left out. */
export function onNews(lists: readonly string[]) {
  for (const l of LISTS) if (lists.includes(l)) due.add(l);
  soon();
}

/** Connected again after a break: whatever changed meanwhile was not heard. */
export const missedNews = () => onNews(LISTS);

export function startNews() {
  document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(); });
  document.addEventListener("pointerdown", () => { held = true; }, true);
  for (const e of ["pointerup", "pointercancel"]) document.addEventListener(e, () => { held = false; }, true);
}
