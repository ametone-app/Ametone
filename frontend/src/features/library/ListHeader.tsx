import { useRef, type ReactNode } from "react";
import { ChevronRight, Shuffle } from "lucide-react";
import { AmbientBackdrop, Image, Tooltip } from "my-you-eye";
import type { LibraryItem } from "@/api";
import { shownPicture, useHidden } from "@/app/minimal";
import type { KeptItem } from "@/features/offline/prefs";
import { playList, playShuffled } from "@/features/player";
import { RoundPlay } from "@/features/player/RoundPlay";
import { InfoTip } from "@/features/settings/InfoLabel";
import { FollowMark } from "@/features/share/follow";
import { useIsMobile } from "@/util/useMediaQuery";
import { HeaderActions, useDownloadAction, useSaveFilesAction, type HeaderAction } from "./HeaderActions";
import { HeaderStats } from "./HeaderStats";
import { useHeaderEdge } from "./headerEdge";
import { ListsButton } from "./lists";

/** One step of the header's breadcrumb; with `onClick` it is a link. `lists`: on a phone it opens the lists instead. */
export interface Crumb {
  label: string;
  onClick?: () => void;
  lists?: boolean;
}

export interface Stat {
  label: string;
  value: string;
  /** Shown in the accent colour (a link's time left). */
  hl?: boolean;
  /** Also in the line under the name, in these words; Tracks and Length are there by themselves. */
  inLine?: boolean;
  words?: string;
  /** The other numbers are not known yet. */
  waits?: boolean;
}

interface Props {
  /** Where the list lives, above the name: "Library › Browse › Artists", "Library › Playlists", "Stats". */
  crumbs: Crumb[];
  /** What kind of list, after the trail ("· Dynamic", "· Built-in"); omitted when the trail says it. */
  kind?: string;
  /** A list's explanation: an (i) after the kind. */
  info?: string;
  /** The list keeps up to date by itself (SHR-28): waves in the top right corner, which say this (place F). */
  live?: string;
  title: string;
  /** The numbers: Tracks and Length under the name, all of them in the Stats window. */
  stats: Stat[];
  /** The tracks whose last 30 days the Stats window draws. */
  days?: LibraryItem[];
  /** One muted line under the title (a Music Folder's name, a Stats list's detail). */
  sub?: ReactNode;
  cover: string | null;
  round?: boolean;
  fallbackIcon: ReactNode;
  /** What Play and Shuffle play (the list as shown, after search and filters). */
  tracks: LibraryItem[];
  /** Download for this list; omitted where it makes no sense. */
  keep?: KeptItem;
  /** The list's own actions after Shuffle and Download, the most used first. */
  actions?: (HeaderAction | false | null | undefined)[];
  /** Behind More: always there, after what found no room. */
  more?: (HeaderAction | false | null | undefined)[];
  /** The red one, last behind More. */
  danger?: HeaderAction | null;
  /** No Shuffle (a Shared list's row is its own actions). */
  noShuffle?: boolean;
  /** A list that does not play (the Trash): no Play button. */
  noPlay?: boolean;
}

/** Header of every list (LIB-15, LIB-58): image, breadcrumb, name and the numbers, then the actions with a round Play at the
 *  right end. */
export function ListHeader({ crumbs, kind, info, live, title, stats, days, sub, cover: picture, round, fallbackIcon, tracks, keep, actions = [], more = [], danger, noShuffle, noPlay }: Props) {
  const plain = useHidden("pictures"), quiet = useHidden("numbers"), cover = shownPicture(picture) || null;
  const n = tracks.length;
  const edge = useRef<HTMLElement>(null);
  useHeaderEdge(edge);
  const mobile = useIsMobile();
  const download = useDownloadAction(keep), saveFiles = useSaveFilesAction(tracks, title, !!keep);
  const shuffle: HeaderAction | false = !noShuffle && { label: "Shuffle", icon: <Shuffle aria-hidden />, onSelect: () => playShuffled(tracks, title) };
  const count = stats.find((x) => x.label === "Tracks")?.value;
  const tail = (
    <>
      {kind && <span className="shrink-0 truncate"><span aria-hidden>· </span>{kind}</span>}
      {info && <InfoTip info={info} />}
    </>
  );
  return (
    <header ref={edge} data-pane="header" className="@container relative min-w-0 overflow-hidden rounded-ui border border-border">
      <AmbientBackdrop src={cover || null} color={plain ? "var(--color-surface)" : "var(--color-primary)"} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-4 @lg:gap-x-5 @lg:p-5">
        {live && (
          <div className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full bg-bg/50 text-primary">
            <InfoTip info={live}><FollowMark className="size-[1.125rem]" /></InfoTip>
          </div>
        )}
        <Image
          src={cover ?? ""} alt="" aspect="square" radius={round ? "full" : "sm"}
          fallback={<span className="grid size-full place-items-center bg-primary-soft text-primary [&_svg]:size-1/3">{fallbackIcon}</span>}
          className="size-24 shrink-0 @lg:size-35"
        />
        {/* The text starts just under the picture's top, whatever its length (LIB-58). */}
        <div className={`relative mt-1.5 flex min-w-0 flex-col gap-1 @lg:mt-2 ${live ? "pr-9 @lg:pr-8" : ""}`}>
          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1 text-xs font-semibold text-muted">
            {crumbs.map((c, i) => (
              <span key={i} className={`flex items-center gap-1 ${i ? "min-w-0 shrink" : "shrink-0"}`}>
                {i > 0 && <ChevronRight aria-hidden className="size-3 shrink-0" />}
                {c.lists && mobile ? (
                  <ListsButton label={c.label} className="-my-2.5 -ml-1 h-9 px-1" />
                ) : c.onClick ? (
                  <button type="button" onClick={c.onClick} className="-mx-0.5 cursor-pointer truncate rounded-ui-sm px-0.5 text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">{c.label}</button>
                ) : (
                  <span className="truncate">{c.label}</span>
                )}
                {/* On a narrow phone the trail may take two lines: the (i) never stands on one alone. */}
                {i === crumbs.length - 1 && tail}
              </span>
            ))}
            {crumbs.length === 0 && tail}
          </nav>
          <h1 className="m-0 line-clamp-2 break-words font-display text-2xl font-extrabold @lg:text-4xl" title={title}>{title}</h1>
          {sub && <span className="truncate text-sm text-muted">{sub}</span>}
          <HeaderStats stats={stats} days={days} keep={keep} />
        </div>
        {/* As tall without Play (the Trash) as with it: every header ends at one height (PLY-43). */}
        <div className="relative col-span-2 flex min-h-13 items-center gap-2">
          <HeaderActions
            title={title} actions={[shuffle, download, ...actions]} more={[...more, saveFiles]} danger={danger}
            head={{ title, sub: count && !quiet ? `${count} track${count === "1" ? "" : "s"}` : undefined, cover, round, icon: fallbackIcon }}
          />
          {!noPlay && (
            <Tooltip content="Play">
              <RoundPlay aria-label={`Play ${title}`} disabled={n === 0} onClick={() => playList(tracks, 0, title, { shuffle: false })} />
            </Tooltip>
          )}
        </div>
      </AmbientBackdrop>
    </header>
  );
}
