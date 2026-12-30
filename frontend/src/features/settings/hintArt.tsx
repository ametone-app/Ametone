import type { HintArt } from "@/app/HintText";

// The small pictures in the hints of Settings; how they look and move is in styles/hints.css.
const dot = (kind: string) => <i className="hint-dot" data-kind={kind} />;
const pane = (kind: string) => <i className="hint-pane" data-kind={kind}><i /></i>;
const light = (kind: string) => <i className="hint-light" data-kind={kind} />;

export const COLOUR_ART: HintArt = { rows: { Blue: dot("blue"), Cover: dot("cover"), RGB: dot("rgb"), Custom: dot("custom") } };
export const SURFACE_ART: HintArt = { rows: { Solid: pane("solid"), Frosted: pane("frosted"), Tinted: pane("tint"), Clear: pane("clear") } };
export const LIGHT_ART: HintArt = { rows: { Still: light("still"), Breath: light("breath"), Beat: light("beat") } };
/** The dots of the legend under the bar (OfflineMeter). */
export const USAGE_ART: HintArt = { rows: { Downloads: dot("kept"), Smart: dot("smart"), "Budget Left": dot("left"), Waiting: dot("waiting"), Phone: null } };

/** One song goes down while the next comes up. */
export const CROSSFADE_ART: HintArt = {
  top: (
    <svg aria-hidden viewBox="0 0 210 44" className="block h-11 w-52" fill="none" strokeWidth="2.5" strokeLinecap="round">
      <path d="M4 10H90C120 10 118 38 146 38" className="stroke-muted" />
      <path d="M66 38C94 38 92 10 122 10H206" className="stroke-primary" />
    </svg>
  ),
};

const example = (sign: string, values: string[], good: boolean) => (
  <>
    <b className="grid size-6 place-items-center rounded-ui-sm bg-fg/10 text-base leading-none">{sign}</b>
    <span className="flex flex-wrap gap-1">{values.map((v) => <span key={v} className={`rounded-full px-2 py-px ${good ? "bg-primary-soft text-primary" : "bg-danger/15 text-danger"}`}>{v}</span>)}</span>
    <span className={good ? "text-success" : "text-danger"}>{good ? "✓" : "✕"}</span>
  </>
);
/** A sign that splits well, and one that takes a name apart. */
export const SEPARATOR_ART: HintArt = {
  example: <span className="inline-grid grid-cols-[auto_auto_auto] items-center gap-x-2.5 gap-y-2">{example(";", ["Artist One", "Artist Two"], true)}{example(",", ["Tyler", "The Creator"], false)}</span>,
};
export const SEPARATOR_INFO = "Splits one field into several values.\nPick a sign that no name contains.";
