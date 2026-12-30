import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Small pictures in a hint: before an option (by its name), over the text, or after its first line. */
export interface HintArt { rows?: Record<string, ReactNode>; top?: ReactNode; example?: ReactNode }

/** Narrows the text to its longest line, so the box ends where the words end. */
function useSnug(text: string) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const scale = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1, left = el.getBoundingClientRect().left, range = document.createRange();
    let right = 0;
    for (const part of el.querySelectorAll("p, dt, dd, [data-hint-art]")) {
      range.selectNodeContents(part);
      for (const r of range.getClientRects()) right = Math.max(right, r.right);
    }
    if (right > left) el.style.width = `${Math.ceil((right - left) / scale) + 1}px`;
  }, [text]);
  return box;
}

/** An (i) text laid out to be read at a glance (VIS-57), one part a line: "• Name: text" is a row, "or" stands between two
 *  rows, "= Name: value" is a value of its own; the first other line leads, the rest follow it. */
export function HintText({ text, art }: { text: string; art?: HintArt }) {
  const box = useSnug(text);
  const lines = text.split("\n"), cut = (l: string) => { const at = l.indexOf(": "); return [l.slice(2, at), l.slice(at + 2)] as const; };
  const rows = lines.filter((l) => l.startsWith("• ") || l === "or"), facts = lines.filter((l) => l.startsWith("= ")).map(cut);
  const plain = lines.filter((l) => !rows.includes(l) && !l.startsWith("= "));
  const lead = lines[0]!.startsWith("• ") || lines[0]!.startsWith("= ") ? null : plain.shift();
  const pictures = !!art?.rows;
  return (
    <div ref={box} className="flex max-w-full min-w-0 flex-col gap-2 text-[0.8125rem] leading-snug">
      {art?.top && <div data-hint-art>{art.top}</div>}
      {lead && <p className="m-0 text-balance">{lead}</p>}
      {art?.example && <div data-hint-art>{art.example}</div>}
      {rows.length > 0 && (
        <dl className={`m-0 grid items-center gap-x-3 gap-y-2 ${pictures ? "grid-cols-[auto_auto_minmax(0,1fr)]" : "grid-cols-[auto_minmax(0,1fr)]"}`}>
          {rows.map((l) => {
            if (l === "or") return <div key="or" className="hint-or col-span-full">or</div>;
            const [name, what] = cut(l);
            return (
              <div key={name} className="contents">
                {pictures && <span aria-hidden className="grid place-items-center">{art.rows![name]}</span>}
                <dt className="max-w-28 font-semibold">{name}</dt>
                <dd className="m-0 text-balance text-muted">{what[0]!.toUpperCase() + what.slice(1)}</dd>
              </div>
            );
          })}
        </dl>
      )}
      {plain.map((l) => <p key={l} className="m-0 text-balance text-muted">{l}</p>)}
      {facts.length > 0 && (
        <dl className="m-0 grid grid-cols-[auto_auto] justify-start gap-x-4 gap-y-1">
          {facts.map(([name, value]) => <div key={name} className="contents"><dt className="text-muted">{name}</dt><dd className="m-0 font-semibold tabular-nums">{value}</dd></div>)}
        </dl>
      )}
    </div>
  );
}
