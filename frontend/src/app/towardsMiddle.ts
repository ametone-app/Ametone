import { useState } from "react";

interface From { align: "start" | "end"; collisionPadding: { top: number; bottom: number; left: number; right: number } }
const EDGE = 12;

/** How a popup opens from its button (VIS-55): it starts there, towards the middle of its card (else of the page), and stays
 *  inside the card or window, off the screen's edge. */
export function opensFrom(button: Element): From {
  const b = button.getBoundingClientRect(), width = document.documentElement.clientWidth, at = b.left + b.width / 2;
  let card: DOMRect | null = null;
  for (let el = button.parentElement; el && el !== document.body; el = el.parentElement) if (el.matches(".bg-surface, [role=dialog], [data-pane], aside")) card = el.getBoundingClientRect();
  return {
    align: at < (card ? (card.left + card.right) / 2 : width / 2) ? "start" : "end",
    collisionPadding: { top: EDGE, bottom: EDGE, left: Math.max(EDGE, card?.left ?? 0), right: Math.max(EDGE, card ? width - card.right : 0) },
  };
}

/** The same for a button whose place depends on the page's width: `press` goes on the button, `from` on the popup. */
export function useOpensFrom() {
  const [from, setFrom] = useState<From>({ align: "start", collisionPadding: { top: EDGE, bottom: EDGE, left: EDGE, right: EDGE } });
  const measure = (e: { currentTarget: Element }) => setFrom(opensFrom(e.currentTarget));
  return { from, press: { onPointerDown: measure, onFocus: measure } };
}
