// Up Next in the small players (PLY-72): the list rises from below the controls and goes back the same way. The player
// around it scrolls; the cover, the title and the controls keep their size.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { calm } from "@/app/performance";
import { usePlayer } from "@/stores/playerStore";

const MS = 380;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);

/** Refs: `box` scrolls, `page` is what it shows while the list is closed, `low` the title and controls, `list` the list.
 *  `most`: the greatest height of a box that grows with the list (the Library's panel); without it the box has one height.
 *  `gap`: room over the title once the list is open. */
export function useQueueRise({ gap, most }: { gap: number; most?: (box: HTMLElement) => number }) {
  const open = usePlayer((s) => s.showQueue && s.queue.length > 0);
  const [there, setThere] = useState(open);
  const box = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null), low = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const how = useRef({ at: 0, height: 0, moving: false });
  if (open && !there) setThere(true);

  useLayoutEffect(() => {
    const b = box.current, p = page.current, c = low.current, l = list.current, h = how.current;
    if (!there || !b || !p || !c || !l) return;
    if (h.at === 0) {
      l.style.display = "none";
      if (most) p.style.height = `${p.offsetHeight}px`; // a short window crops the cover: it stays as it was
      l.style.display = "";
      p.style.flexShrink = "0";
      b.style.overflowY = "auto";
    }
    l.style.height = open ? "auto" : `${h.height}px`; // the last track may just have gone
    if (open) h.height = l.offsetHeight;
    const tall = h.height, room = p.offsetHeight + tall - (most ? most(b) : b.clientHeight);
    const top = open ? Math.max(0, Math.min(room, p.offsetHeight - c.offsetHeight - gap)) : b.scrollTop / (h.at || 1);
    const from = h.at, to = open ? 1 : 0, start = performance.now();
    let frame = 0;
    const put = (k: number) => {
      h.at = k;
      if (most) l.style.height = `${k * tall}px`; /* costly: the panel grows with its list */
      b.scrollTop = k * top;
    };
    const step = (now: number) => {
      const t = calm() ? 1 : Math.min(1, Math.max(0, now - start) / MS);
      put(from + (to - from) * ease(t));
      if (t < 1) return void (frame = requestAnimationFrame(step));
      h.moving = false;
      if (open) return void (l.style.height = "auto");
      p.style.height = p.style.flexShrink = b.style.overflowY = "";
      setThere(false);
    };
    h.moving = true;
    if (calm()) step(start);
    else { put(from); frame = requestAnimationFrame(step); }
    return () => cancelAnimationFrame(frame);
  }, [open, there, gap, most]);

  // Scrolled back to its top by hand, the full-height player has put the list away: it is closed.
  useEffect(() => {
    const b = box.current;
    if (!there || most || !b) return;
    let was = 0;
    const scrolled = () => {
      if (!how.current.moving && was > 0 && b.scrollTop <= 0) usePlayer.getState().patch({ showQueue: false });
      was = b.scrollTop;
    };
    b.addEventListener("scroll", scrolled, { passive: true });
    return () => b.removeEventListener("scroll", scrolled);
  }, [there, most]);
  return { there, box, page, low, list };
}
