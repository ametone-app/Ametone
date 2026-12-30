// A short message in the capsule: what the capsule grows into, and the same words as a line in its open list.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Check } from "lucide-react";
import { nextMessage, type Message } from "./messages";

export function MessageText({ m }: { m: Message }) {
  return (
    <div role={m.bad ? "alert" : "status"} aria-live={m.bad ? "assertive" : "polite"} className="flex min-w-0 items-center gap-2.5 text-sm font-medium">
      <span aria-hidden className={`grid size-[1.125rem] shrink-0 place-items-center rounded-full text-xs font-bold ${m.bad ? "bg-danger text-danger-fg" : "bg-success text-success-fg"}`}>
        {m.bad ? "!" : <Check className="size-3" strokeWidth={3.5} />}
      </span>
      <span className="min-w-0">
        {m.text}
        {m.more && <span className="block text-xs font-normal text-muted">{m.more}</span>}
      </span>
    </div>
  );
}

/** The message on the capsule: it gives the box its size. A tap or a swipe up sends it away. */
export function CapsuleMessage({ message, box }: { message: Message | null; box: RefObject<HTMLDivElement | null> }) {
  const words = useRef<HTMLDivElement>(null);
  // The words stay while the box shrinks.
  const [kept, setKept] = useState(message);
  if (message && message !== kept) setKept(message);
  useLayoutEffect(() => {
    const el = words.current, b = box.current;
    if (!el || !b) return;
    const size = () => { b.style.setProperty("--msg-w", `${Math.ceil(el.getBoundingClientRect().width)}px`); b.style.setProperty("--msg-h", `${el.offsetHeight}px`); };
    size();
    const o = new ResizeObserver(size);
    o.observe(el);
    return () => o.disconnect();
  }, [kept, box]);
  const on = !!message;
  useEffect(() => {
    const b = box.current;
    if (!on || !b) return;
    let from = 0;
    // Not heard by an open dialog, which would take it for a press outside and close.
    const down = (e: PointerEvent) => { e.stopPropagation(); from = e.clientY; };
    const move = (e: PointerEvent) => { if (from && from - e.clientY > 24) { from = 0; nextMessage(); } };
    const click = (e: MouseEvent) => { e.stopPropagation(); nextMessage(); };
    b.addEventListener("pointerdown", down);
    b.addEventListener("pointermove", move);
    b.addEventListener("click", click);
    return () => { b.removeEventListener("pointerdown", down); b.removeEventListener("pointermove", move); b.removeEventListener("click", click); };
  }, [on, box]);
  return <div ref={words} aria-hidden={!on} className="going-message">{kept && <MessageText key={kept.id} m={kept} />}</div>;
}
