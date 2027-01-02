import { useRef, type PointerEvent as RPointerEvent, type MouseEvent as RMouseEvent } from "react";

const SLOP = 8; // px before a press counts as a drag

/** Swipe a bar off (or drag it, with a mouse) to either side, fading as it goes (`--away` 0 to 1, drawn in glass.css): past a third of its width
 *  `onAway` runs, else it springs back; a quick flick counts only to the right. Never starts on `[data-no-swipe]`, and the click that ends a swipe is swallowed. */
export function useSwipeAway<T extends HTMLElement>(onAway: () => void) {
  const ref = useRef<T>(null);
  const drag = useRef<{ x: number; y: number; t: number; w: number; moved: boolean } | null>(null);
  const swallow = useRef(false);
  const settle = (el: T, to: "back" | -1 | 1) => {
    el.style.transition = "transform var(--duration-normal) var(--ease-out), --away var(--duration-normal) var(--ease-out)";
    if (to === "back") {
      el.style.transform = "";
      el.style.setProperty("--away", "0");
      return;
    }
    el.style.transform = `translateX(${to * (el.getBoundingClientRect().width + 16)}px)`;
    el.style.setProperty("--away", "1.43");
    let done = false;
    const finish = () => { if (!done) { done = true; onAway(); } };
    el.addEventListener("transitionend", finish, { once: true });
    setTimeout(finish, 400); // in case no transition runs (reduced motion)
  };
  return {
    ref,
    onPointerDown(e: RPointerEvent<T>) {
      const el = ref.current;
      if (!el || e.button > 0 || (e.target as Element).closest("[data-no-swipe]")) return;
      const r = el.getBoundingClientRect();
      drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), w: r.width, moved: false };
    },
    onPointerMove(e: RPointerEvent<T>) {
      const d = drag.current, el = ref.current;
      if (!d || !el) return;
      if (!e.buttons) { drag.current = null; return; } // the mouse was let go outside the window
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < SLOP) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          drag.current = null;
          return;
        }
        d.moved = true;
        el.setPointerCapture(e.pointerId);
        el.style.transition = "none";
      }
      el.style.transform = `translateX(${dx}px)`;
      el.style.setProperty("--away", (Math.min(1, Math.abs(dx) / d.w)).toFixed(3));
    },
    onPointerUp(e: RPointerEvent<T>) {
      const d = drag.current, el = ref.current;
      drag.current = null;
      if (!d || !el || !d.moved) return;
      swallow.current = true;
      const dx = e.clientX - d.x, speed = dx / Math.max(1, performance.now() - d.t);
      settle(el, dx > d.w / 3 || (dx > 40 && speed > 0.6) ? 1 : dx < -d.w / 3 ? -1 : "back");
    },
    onPointerCancel() {
      const d = drag.current, el = ref.current;
      drag.current = null;
      if (d?.moved && el) settle(el, "back");
    },
    onClickCapture(e: RMouseEvent<T>) {
      if (!swallow.current) return;
      swallow.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}
