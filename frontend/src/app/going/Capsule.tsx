// The capsule under the top bar (docs/spec/notices.md): closed it fills with what goes on, a press grows it into the list.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button, Progress, Tooltip } from "my-you-eye";
import { GroupHeading } from "@/app/GroupHeading";
import { useBackToClose } from "@/util/useBackToClose";
import { useGoingOpen, useGoings, wholeProgress, type Going } from "./going";
import { AskRow } from "./AskRow";
import { CapsuleMessage, MessageText } from "./CapsuleMessage";
import { useMessages } from "./messages";
import { NONE, useNamed, useOrder, useSteady } from "./timing";

export function Capsule() {
  const now = useGoings((s) => s.all), asks = now.filter((g) => g.ask);
  const message = useMessages((s) => s.now);
  const shown = useSteady(now.length > 0, asks.length > 0);
  const [open, setOpen] = useState(false), [folded, setFolded] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLDivElement>(null), hit = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const up = open && shown, all = useOrder(now, up);
  const close = useCallback(() => {
    setOpen(false);
    if (list.current?.contains(document.activeElement)) hit.current?.focus({ preventScroll: true });
  }, []);
  useBackToClose(up, close);
  // The last decision is made and nothing else goes on: it closes. A line that went took the focus along.
  const decided = useRef(false), keys = now.map((g) => g.key).join(" ");
  useEffect(() => {
    if (up && decided.current && !keys) close();
    else if (up && document.activeElement === document.body) list.current?.focus({ preventScroll: true });
    decided.current = asks.length > 0;
  }, [up, keys, asks.length, close]);
  useEffect(() => {
    useGoingOpen.setState({ open: up });
    if (!up) return;
    list.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); close(); } };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [up, close]);
  // Gone while open: closed too, so the next one does not come up open.
  if (open && !shown) setOpen(false);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const o = new ResizeObserver(() => setHeight(el.offsetHeight));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  // What it says beside the mark for a moment: again only for a new one.
  const away = now.some((g) => g.key === "library"), name = away ? "Library Away" : asks.length > 1 ? `${asks.length} Items Need Attention` : (asks[0]?.ask?.name ?? "");
  const named = useNamed(shown ? [away ? "library" : "", ...asks.map((g) => g.key)].filter(Boolean) : NONE) && !!name && !up && !message;
  const word = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (name) box.current?.style.setProperty("--name-w", `${Math.ceil(word.current!.scrollWidth) + 32}px`); }, [name]);
  const style = { "--going-h": `${height}px`, "--going-fill": `${wholeProgress(all)}%` } as CSSProperties;
  return (
    <>
      <div aria-hidden className="going-shade" data-open={up || undefined} onClick={close} />
      <div
        ref={box} data-going={shown ? all.map((g) => g.key).join(" ") : undefined} data-open={up || undefined} data-named={named || undefined}
        data-needs={all.some((g) => g.needs) || undefined} data-message={(!!message && !up) || undefined} className="going" style={style}
      >
        <i aria-hidden className="going-fill" />
        <span aria-hidden={!named} role="status" className="going-name"><span ref={word}>{name}</span></span>
        <CapsuleMessage message={up ? null : message} box={box} />
        <div
          ref={list} role={up ? "dialog" : undefined} data-in-page aria-label="Going On" tabIndex={-1} inert={!up}
          className="going-list flex flex-col gap-1 p-4 outline-none"
        >
          <GroupHeading title="Going On" className="shrink-0" action={
            <Tooltip content="Close"><Button type="button" variant="ghost" size="icon-sm" aria-label="Close" className="-me-1.5" onClick={close}><X aria-hidden /></Button></Tooltip>
          } />
          <ul className="m-0 flex max-h-[min(60dvh,28rem)] min-h-0 list-none flex-col overflow-y-auto overscroll-contain p-0">
            {all.map((g) => g.ask
              ? <AskRow key={g.key} g={g} folds={all.length > 1} open={folded[g.key] !== undefined ? !folded[g.key] : g.key === all.find((x) => x.ask)?.key} onOpen={(on) => setFolded({ ...folded, [g.key]: !on })} onLeave={close} />
              : <Line key={g.key} g={g} onLeave={close} />)}
            {!all.length && <li className="py-2 text-sm text-muted">All done.</li>}
          </ul>
          {up && message && <div key={message.id} className="shrink-0 border-t border-border-subtle pt-3"><MessageText m={message} /></div>}
        </div>
      </div>
      {shown && !up && !message && (
        <button ref={hit} type="button" className="going-hit" data-named={named || undefined} aria-label={asks.length ? `${name}. Show What Is Going On` : "Show What Is Going On"} aria-expanded={false} onClick={() => setOpen(true)} />
      )}
    </>
  );
}

function Line({ g, onLeave }: { g: Going; onLeave: () => void }) {
  const [more, setMore] = useState(false);
  const words = (
    <span className="flex min-w-0 flex-1 flex-col text-left">
      <span className="flex min-w-0 items-center gap-1 text-sm font-semibold tabular-nums">
        <span className="min-w-0 truncate">{g.title}</span>
        {g.more && <ChevronDown aria-hidden className={`size-4 shrink-0 text-muted transition-transform ${more ? "rotate-180" : ""}`} />}
      </span>
      {g.note && <span className={`text-xs text-muted ${g.needs ? "line-clamp-2" : "truncate"}`}>{g.note}</span>}
      {g.progress !== undefined && <Progress className="mt-1.5" size="xs" value={g.progress} aria-label={g.title} />}
    </span>
  );
  const icon = <span className={`grid size-9 shrink-0 place-items-center rounded-ui-sm bg-secondary [&>svg]:size-[1.125rem] ${g.needs ? "text-warning" : "text-muted"}`}>{g.icon}</span>;
  return (
    <li data-going-line={g.key} className="flex min-w-0 shrink-0 flex-col">
      <div className="flex min-w-0 items-center gap-3 py-2">
        {g.more
          ? <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-ui-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">{icon}{words}</button>
          : <>{icon}{words}</>}
        {g.button && (
          <Button type="button" variant="secondary" size="sm" className="shrink-0" loading={g.button.busy} onClick={() => { if (g.button!.label === "Show") onLeave(); g.button!.onClick(); }}>
            {g.button.label}
          </Button>
        )}
      </div>
      {more && g.more}
    </li>
  );
}
