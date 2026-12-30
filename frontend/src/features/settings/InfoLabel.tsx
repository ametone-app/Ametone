import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";
import { create } from "zustand";
import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "my-you-eye";
import { HintText, type HintArt } from "@/app/HintText";
import { useOpensFrom } from "@/app/towardsMiddle";

/** Touch screens have no hover: there the (i) opens and closes on a tap. */
const touch = () => typeof matchMedia !== "undefined" && matchMedia("(hover: none)").matches;

/** The one (i) popup that is open: opening another closes it. */
const useOpenInfo = create<{ id: string | null }>(() => ({ id: null }));
const closeInfo = (id: string) => useOpenInfo.setState((s) => (s.id === id ? { id: null } : s));

/** A setting's name with an (i) for the longer explanation. The (i) is its own button, so a tap on it never toggles the
 *  label's switch. */
export function InfoLabel({ children, info, art }: { children: ReactNode; info: string; art?: HintArt }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      <InfoTip info={info} art={art} />
    </span>
  );
}

/** The (i) alone: opens on hover, on focus and on a tap, laid out by `HintText`. `children` replaces the (i) (a role badge).
 *  `popup`: what it shows instead of the text; that one opens by a press only, since it has something to press. */
export function InfoTip({ info, art, children, popup }: { info: string; art?: HintArt; children?: ReactNode; popup?: ReactNode }) {
  // Shared, not each its own: the trigger keeps its tap to itself (the row must not react), so an open popup never
  // hears a tap on another (i) and stayed open beside it.
  const id = useId();
  const open = useOpenInfo((s) => s.id === id);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { from, press } = useOpensFrom();
  useEffect(() => () => { clearTimeout(wait.current); closeInfo(id); }, [id]);
  const show = () => useOpenInfo.setState({ id });
  const later = (fn: () => void, ms: number) => { clearTimeout(wait.current); wait.current = setTimeout(fn, ms); };
  const leave = (e: PointerEvent) => { if (e.pointerType === "mouse" && !popup) later(() => closeInfo(id), 120); };
  return (
    <Popover open={open} onOpenChange={(on) => (on ? show() : closeInfo(id))}>
      <PopoverTrigger asChild>
        <button
          type="button" aria-label={info.replace(/^[•=] /gm, "")} data-hit data-info className={children ? "relative inline-flex shrink-0" : "relative -m-1 inline-flex shrink-0 p-1 text-muted"}
          // A mouse has it open already: the click that follows leaves it so.
          onClick={(e) => { e.stopPropagation(); if (open && !popup && !touch()) e.preventDefault(); }}
          onPointerDown={press.onPointerDown}
          onPointerEnter={(e) => { if (e.pointerType !== "mouse" || popup) return; press.onPointerDown(e); later(show, 200); }}
          onPointerLeave={leave}
          onFocus={(e) => { press.onFocus(e); if (!popup && e.currentTarget.matches(":focus-visible")) show(); }}
          onBlur={() => { if (!popup) closeInfo(id); }}
        >
          {children ?? <Info aria-hidden className="size-3.5" />}
        </button>
      </PopoverTrigger>
      {/* The focus stays on the (i), and does not come back to it on closing: a popup opening in its place would close. */}
      <PopoverContent
        side="top" {...from} className={`max-h-(--radix-popover-content-available-height) w-max max-w-[min(20rem,calc(100vw-2rem))] overflow-y-auto ${popup ? "" : "px-3.5 py-3"}`} data-info-text="" role={popup ? "dialog" : "tooltip"}
        onOpenAutoFocus={(e) => { if (!popup) e.preventDefault(); }} onCloseAutoFocus={(e) => e.preventDefault()}
        onPointerEnter={() => clearTimeout(wait.current)} onPointerLeave={leave}
      >
        {popup ?? <HintText text={info} art={art} />}
      </PopoverContent>
    </Popover>
  );
}
