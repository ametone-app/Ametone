import { useHidden } from "@/app/minimal";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDownToLine, Ellipsis, FolderDown } from "lucide-react";
import { DropdownMenuItem, DropdownMenuSeparator, DropdownSubmenu, DropdownSubmenuContent, DropdownSubmenuTrigger, Tooltip } from "my-you-eye";
import { NO_FOLDER_PICKER, usePickers } from "@/api/local/pickers";
import { useOpensFrom } from "@/app/towardsMiddle";
import type { LibraryItem } from "@/api";
import { toggleKeep, useIsKept, useKeepAvailable, useKeptFraction, useKeptProgress, useKeptWhy } from "@/features/offline/keep";
import type { KeptItem } from "@/features/offline/prefs";
import { WAITING } from "@/features/offline/useTrackOffline";
import { remPx } from "@/util/useMediaQuery";
import { afterSheet, MenuButton, openMenuSheet, type SheetModel } from "./MenuSheet";
import { canSaveToFolder, notInFolder, saveToFolder } from "./saveToFolder";

export interface HeaderAction {
  /** Its full name: in the menus, and what a screen reader says. */
  label: string;
  /** The word under the icon, where the name is longer. */
  short?: string;
  icon: ReactNode;
  /** On the icon's corner: a number. */
  badge?: ReactNode;
  tip?: string;
  disabled?: boolean;
  pressed?: boolean;
  destructive?: boolean;
  onSelect: () => void;
  /** Opens a choice: a sheet on a phone, a list elsewhere. */
  choose?: { sheet: () => SheetModel; lines: { label: string; icon: ReactNode; onSelect: () => void }[] };
}
type Given = (HeaderAction | false | null | undefined)[];

/** Download, with what goes on in the arrow's colour: pulsing while it downloads, amber while it waits, blue once all is here. */
export function useDownloadAction(item: KeptItem | undefined): HeaderAction | null {
  const { kind, key } = item ?? { kind: "track" as const, key: "" };
  const available = useKeepAvailable(), kept = useIsKept(kind, key);
  const p = useKeptProgress(kind, key), fraction = useKeptFraction(kind, key), why = useKeptWhy(kind, key);
  if (!item || !available) return null;
  const done = kept && !!p && p.total > 0 && p.stored >= p.total, pct = Math.min(99, Math.floor(fraction * 100));
  return {
    label: !kept ? "Download" : "Remove Download", short: "Download", pressed: kept,
    tip: !kept ? undefined : done ? "Downloaded. Click to remove it" : why ? WAITING[why] : `Downloading (${pct}%)`,
    icon: <ArrowDownToLine aria-hidden className={!kept ? undefined : done ? "text-primary" : why ? "text-warning" : "text-primary offline-pulse"} />,
    onSelect: () => void toggleKeep(item),
  };
}

/** Save Files (the Android app on a server): the list as shown becomes files in the Music Folder. */
export function useSaveFilesAction(tracks: LibraryItem[], title: string, on: boolean): HeaderAction | null {
  const noFolder = usePickers((p) => p.noFolder);
  if (!on || !canSaveToFolder()) return null;
  const left = notInFolder(tracks).length, all = tracks.length > 0 && !left;
  return {
    label: all ? "In Music Folder" : `Save Files (${left})`, icon: <FolderDown aria-hidden />, tip: noFolder ? NO_FOLDER_PICKER : undefined,
    disabled: noFolder || all, onSelect: () => void saveToFolder(tracks, `"${title}"`),
  };
}

/** One button's width and the gap, in rem: the same for all, so nothing shifts from list to list. */
const SLOT = { narrow: 3.375, wide: 4.5 }, GAP = { narrow: 0.125, wide: 0.25 };

/** The actions of a list (LIB-17): icon over a word, the most used first. What has no room goes behind More at the end,
 *  before `more`, what is always there. */
export function HeaderActions({ title, actions, more = [], danger, head }: { title: string; actions: Given; more?: Given; danger?: HeaderAction | null; head: Omit<SheetModel, "big" | "rest" | "danger"> }) {
  const box = useRef<HTMLDivElement>(null);
  const all = actions.filter((a) => !!a), rest = more.filter((a) => !!a);
  const [room, setRoom] = useState({ wide: false, fits: 99 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const rem = remPx(), w = el.clientWidth / rem, wide = (el.closest("header")?.clientWidth ?? 0) / rem >= 32;
      const slot = wide ? SLOT.wide : SLOT.narrow, gap = wide ? GAP.wide : GAP.narrow, fits = Math.max(2, Math.floor((w + gap + 0.01) / (slot + gap)));
      setRoom((r) => (r.wide === wide && r.fits === fits ? r : { wide, fits }));
    };
    fit();
    const o = new ResizeObserver(fit);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const folded = useHidden("actions"); // all of them behind More
  const extra = rest.length > 0 || (danger && !danger.disabled);
  const n = folded ? 0 : extra || all.length > room.fits ? Math.min(all.length, room.fits - 1) : all.length;
  const over = [...all.slice(n), ...rest];
  const slot = { width: `${room.wide ? SLOT.wide : SLOT.narrow}rem` }, look = room.wide ? "h-13 text-xs" : "h-12 text-[0.6875rem]";
  // Lower by half of the word and its gap: the middle of the icons is the middle of Play.
  return (
    <div ref={box} role="group" aria-label="List actions" className={`relative -ml-1 flex min-w-0 flex-1 items-center gap-0.5 @lg:-ml-3 @lg:gap-1 ${room.wide ? "top-2.5" : "top-[0.64rem]"}`}>
      {all.slice(0, n).map((a) => <Action key={a.label} a={a} className={look} style={slot} />)}
      {(over.length > 0 || extra) && <More title={title} over={over} danger={danger} head={head} className={look} style={slot} />}
    </div>
  );
}

const BUTTON = "flex shrink-0 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-ui-sm font-medium focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-[1.0625rem]";
const LIVE = "cursor-pointer text-fg hover:bg-fg/10";
interface Look { className: string; style: { width: string } }

function Action({ a, className, style }: { a: HeaderAction } & Look) {
  const { from, press } = useOpensFrom();
  const button = (
    <button
      type="button" aria-label={a.label} aria-pressed={a.pressed} aria-disabled={a.disabled || undefined} style={style} {...(a.choose ? press : {})}
      onClick={a.choose || a.disabled ? undefined : a.onSelect} className={`${BUTTON} ${a.disabled ? "cursor-not-allowed text-fg/40" : LIVE} ${className}`}
    >
      <span className="relative grid place-items-center">{a.icon}{a.badge && <span data-corner-badge className="pointer-events-none absolute -top-2 left-full -ml-1.5">{a.badge}</span>}</span>
      <span aria-hidden>{a.short ?? a.label}</span>
    </button>
  );
  if (a.choose) return <MenuButton sheet={a.choose.sheet} align={from.align} trigger={button}>{a.choose.lines.map((l) => <DropdownMenuItem key={l.label} onSelect={l.onSelect}>{l.icon} {l.label}</DropdownMenuItem>)}</MenuButton>;
  // The word is there already: a tooltip only where it says more.
  return a.tip ? <Tooltip content={a.tip}>{button}</Tooltip> : button;
}

function More({ title, over, danger, head, className, style }: { title: string; over: HeaderAction[]; danger?: HeaderAction | null; head: Omit<SheetModel, "big" | "rest" | "danger"> } & Look) {
  const { from, press } = useOpensFrom();
  const sheet = (): SheetModel => ({
    ...head, big: [], danger,
    rest: over.map((a) => ({ label: a.label, icon: a.icon, disabled: a.disabled, onSelect: a.choose ? afterSheet(() => openMenuSheet(a.choose!.sheet())) : a.onSelect })),
  });
  return (
    <MenuButton
      sheet={sheet} align={from.align}
      trigger={<button type="button" aria-label={`More for ${title}`} style={style} {...press} className={`${BUTTON} ${LIVE} ${className}`}><Ellipsis aria-hidden /><span aria-hidden>More</span></button>}
    >
      {over.map((a) => a.choose ? (
        <DropdownSubmenu key={a.label}>
          <DropdownSubmenuTrigger>{a.icon} {a.label}</DropdownSubmenuTrigger>
          <DropdownSubmenuContent>{a.choose.lines.map((l) => <DropdownMenuItem key={l.label} onSelect={l.onSelect}>{l.icon} {l.label}</DropdownMenuItem>)}</DropdownSubmenuContent>
        </DropdownSubmenu>
      ) : <DropdownMenuItem key={a.label} disabled={a.disabled} onSelect={a.onSelect}>{a.icon} {a.label}</DropdownMenuItem>)}
      {danger && <>{over.length > 0 && <DropdownMenuSeparator />}<DropdownMenuItem destructive disabled={danger.disabled} onSelect={danger.onSelect}>{danger.icon} {danger.label}</DropdownMenuItem></>}
    </MenuButton>
  );
}
