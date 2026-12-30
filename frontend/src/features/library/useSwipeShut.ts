import { useEffect } from "react";
import { calm } from "@/app/performance";

const SLOP = 10; // px before a press counts as a swipe
const FLAT = 1.5; // so much more sideways than up or down
const FLICK_PX = 24, FLICK_SPEED = 0.4, RECENT_MS = 80;

interface Drag { id: number; x: number; y: number; from: number; dx: number; on: boolean; points: [number, number][] }

const place = (el: HTMLElement) => new DOMMatrix(getComputedStyle(el).transform).m41;

/** Swipe a panel at the left edge shut (LIB-10): it follows the finger, its dark ground fades with it. Past a third of its
 *  width, or in a quick swipe to the left, it goes; else it springs back. A tap, a scroll, a second finger, a swipe to the
 *  right and a finger that turns back leave it open, and the end of a swipe presses nothing. */
export function useSwipeShut(open: boolean, find: () => HTMLElement | null, shut: () => void) {
  useEffect(() => {
    if (!open) return;
    let drag: Drag | null = null, leaving = false, swallow = 0;
    const back = () => find()?.previousElementSibling as HTMLElement | null;
    // Held by animations of their own, which lie over the panel's sliding in and out and leave it as it is.
    let held: Animation[] = [];
    const free = () => { held.forEach((a) => a.cancel()); held = []; };
    const show = (from: number, to: number, how: KeyframeAnimationOptions) => {
      const el = find(), b = back();
      if (!el) return;
      const w = el.offsetWidth, was = held;
      held = [el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { fill: "both", ...how })];
      if (b) held.push(b.animate([{ opacity: 1 + from / w }, { opacity: 1 + to / w }], { fill: "both", ...how }));
      was.forEach((a) => a.cancel());
    };
    const glide = (to: number, ms: number, easing: string, done: () => void) => {
      const el = find();
      if (!el) return;
      show(place(el), to, { duration: calm() ? 1 : ms, easing });
      const mine = held[0]!;
      mine.finished.then(() => { if (held[0] === mine) done(); }, () => {});
    };
    const settle = (e: PointerEvent, cancelled: boolean) => {
      const d = drag, el = find();
      if (!d || d.id !== e.pointerId) return;
      drag = null;
      if (!d.on || !el) return;
      swallow = performance.now() + 400;
      const [t0, x0] = d.points.find(([t]) => e.timeStamp - t <= RECENT_MS) ?? d.points.at(-1)!;
      const speed = (e.clientX - x0) / Math.max(e.timeStamp - t0, 1), at = place(el), w = el.offsetWidth;
      const flick = e.clientX - d.points[0]![1] < -FLICK_PX && speed < -FLICK_SPEED, turned = speed > 0.1;
      if (cancelled || (!flick && (turned || at > -w / 3))) return glide(0, 200, "cubic-bezier(0.2, 0, 0, 1)", free);
      leaving = true;
      const left = w + at, v = Math.max(-speed, 0.01), ms = Math.min(260, Math.max(110, (1.5 * left) / v));
      const slope = Math.min(3.8, Math.max(1, (v * ms) / Math.max(left, 1)));
      glide(-w, ms, `cubic-bezier(0.25, ${(0.25 * slope).toFixed(3)}, 0.6, 1)`, () => {
        for (const x of [el, back()]) if (x) x.style.animation = "none"; // it is out already
        shut();
      });
    };
    const down = (e: PointerEvent) => {
      const el = find(), t = e.target as Node;
      if (drag || leaving || !el || !e.isPrimary || e.button > 0 || !(el.contains(t) || back()?.contains(t))) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: 0, dx: 0, on: false, points: [[e.timeStamp, e.clientX]] };
    };
    const move = (e: PointerEvent) => {
      const d = drag, el = find();
      if (!d || d.id !== e.pointerId || !el) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.on) {
        if (Math.hypot(dx, dy) < SLOP) return;
        // Up, down or to the right, or a menu opened under the finger meanwhile: not a swipe of this panel.
        const over = [...document.querySelectorAll("[role=dialog][data-state=open], [role=menu]")].some((o) => o !== el);
        if (dx > -SLOP * 0.7 || -dx < Math.abs(dy) * FLAT || over) return void (drag = null);
        d.on = true;
        d.x = e.clientX; // it starts from under the finger, without a jump
        d.from = place(el);
      }
      d.dx = e.clientX - d.x;
      d.points.push([e.timeStamp, e.clientX]);
      const x = Math.min(0, d.from + d.dx);
      show(x, x, { duration: 1 });
    };
    const up = (e: PointerEvent) => settle(e, false), off = (e: PointerEvent) => settle(e, true);
    const click = (e: MouseEvent) => {
      if (!leaving && performance.now() > swallow) return;
      e.stopPropagation();
      e.preventDefault();
    };
    const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", off], ["click", click]] as const;
    for (const [on, fn] of heard) document.addEventListener(on, fn as EventListener, true);
    return () => { for (const [on, fn] of heard) document.removeEventListener(on, fn as EventListener, true); };
  }, [open, find, shut]);
}
