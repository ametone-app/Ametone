// A decision in the capsule's list (NTC-09): its words and its buttons. With several, each folds up and the first is open.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "my-you-eye";
import type { AskButton, Going } from "./going";

export function AskRow({ g, folds, open, onOpen, onLeave }: { g: Going; folds: boolean; open: boolean; onOpen: (on: boolean) => void; onLeave: () => void }) {
  const [details, setDetails] = useState(false);
  const ask = g.ask!, wide = open || !folds;
  const words = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-ui-sm bg-secondary text-warning [&>svg]:size-[1.125rem]">{g.icon}</span>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="text-sm font-semibold [overflow-wrap:anywhere]">{g.title}</span>
        <span className="text-xs leading-normal text-muted [overflow-wrap:anywhere]">{wide ? g.note : ask.short}</span>
      </span>
      {folds && <ChevronDown aria-hidden className={`size-4 shrink-0 self-center text-muted transition-transform ${open ? "rotate-180" : ""}`} />}
    </>
  );
  const press = (b: AskButton) => { if (b.leaves) onLeave(); b.onClick(); };
  const buttons = ask.buttons.filter((b) => b.look !== "ghost"), quiet = ask.buttons.filter((b) => b.look === "ghost");
  const button = (b: AskButton, className: string) => (
    <Button key={b.label} type="button" size="sm" variant={b.look ?? "secondary"} className={className} disabled={b.disabled} onClick={() => press(b)}>{b.label}</Button>
  );
  return (
    <li data-going-line={g.key} data-ask="" className="flex min-w-0 shrink-0 flex-col gap-3 border-border-subtle py-3 first:pt-1 last:pb-1 [&:not(:last-child)]:border-b">
      {folds
        ? <button type="button" aria-expanded={open} onClick={() => onOpen(!open)} className="flex min-w-0 cursor-pointer items-start gap-3 rounded-ui-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">{words}</button>
        : <div className="flex min-w-0 items-start gap-3">{words}</div>}
      {wide && details && <p className="m-0 ps-12 text-xs leading-normal text-muted [overflow-wrap:anywhere]">{ask.details}</p>}
      {wide && (
        <div className="flex min-w-0 flex-wrap gap-2">
          {ask.details && button({ label: details ? "Less" : "Details", look: buttons.length ? "ghost" : undefined, onClick: () => setDetails(!details) }, "flex-auto")}
          {buttons.map((b) => button(b, "flex-auto"))}
          {quiet.map((b) => button(b, "w-full"))}
        </div>
      )}
    </li>
  );
}
