import { useHidden } from "@/app/minimal";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ChevronDown, ChevronUp, LayoutGrid, Music, Plus, User } from "lucide-react";
import { Button, EmptyState, Badge, MediaCard, ScrollArea, Tooltip } from "my-you-eye";
import { useDragScroll } from "@/util/useDragScroll";
import { useFlip } from "@/util/useFlip";
import { useRowWindow } from "@/app/useRowWindow";
import { ListsButton } from "../lists";
import type { LibraryItem, Pin } from "@/api";
import { useBrowsePins } from "@/stores/browsePins";
import { BrowseTabs } from "./BrowseTabs";
import { FacetCard } from "./FacetCard";
import { openNewGroup } from "./GroupDialog";
import { useCanKeepGroups, useKeptGroups, withKept } from "./keptGroups";
import { BROWSE_FIELDS, facetsFor, kindLabel, pinnedFirst, type Facet } from "./facets";
import { useHeld, useLoadAhead } from "./heldPictures";
import { beforePins, usePins } from "../pins";
import { useFacetCovers } from "./useFacetCovers";

interface Props {
  items: LibraryItem[];
  field: string;
  onField: (field: string) => void;
  onOpen: (facet: Facet) => void;
  /** The full grid (Show All) instead of one sideways row. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Cards in the row show this many before "Show All". */
const ROW_LIMIT = 12;

/** The pins of one field as one text: Browse's order changes only when it does. */
const orderOf = (pins: Pin[], field: string) => pins.filter((p) => p.field === field).map((p) => p.value).join("\n");

/** Browse's covers: tabs, then one sideways row of artists, albums or genres. "Show All N" opens the grid in place,
 *  "Show Less" folds it back. */
export function BrowseGrid({ items, field, onField, onOpen, open, onOpenChange }: Props) {
  const { cover } = useFacetCovers();
  const rowRef = useRef<HTMLDivElement>(null);
  const pins = usePins(), order = orderOf(pins, field);
  const kept = useKeptGroups();
  const canAdd = useCanKeepGroups();
  const groups = (f: string) => pinnedFirst(withKept(facetsFor(items, f), f, kept), f, pins);
  const all = groups(field);
  const shown = open ? all : all.slice(0, ROW_LIMIT);
  useDragScroll(rowRef, !open && all.length > 0); // mouse: drag or wheel scrolls the card row sideways
  const capture = useFlip(rowRef, `${open}\n${order}`);
  useEffect(() => {
    const note = (next: Pin[]) => { if (orderOf(next, field) !== order) capture(); };
    beforePins.add(note);
    return () => void beforePins.delete(note);
  });
  const tiles = shown.length + (canAdd ? 1 : 0);
  const fit = useColumns(rowRef, tiles > 0);
  const drawn = useRowWindow(rowRef, tiles, Number.isFinite(fit) ? fit : 1, 5, 12, open); // 12: pb-3
  const pictures = shown.slice(drawn.from, drawn.to).map((f) => cover(field, f));
  useHeld(pictures);
  const tags = useBrowsePins((s) => s.pins);
  const now = useMemo(() => ({ items, pins, kept, cover, field, tags }), [items, pins, kept, cover, field, tags]);
  useLoadAhead(now, () => [...BROWSE_FIELDS.map((f) => f.field), ...tags].filter((f) => f !== field)
    .map((f) => () => groups(f).slice(0, ROW_LIMIT).map((g) => cover(f, g))));
  const quiet = useHidden("numbers");
  const circular = field === "artist";
  const cards = shown.slice(drawn.from, drawn.to).map((f, i) => (
    <FacetCard
      key={f.value}
      field={field}
      value={f.value}
      className={CARD_W}
      badge={quiet ? undefined : <CoverCount n={f.count} />}
      badgePlacement={BADGE_PLACEMENT}
      cover={pictures[i]!}
      circular={circular}
      empty={!f.count}
      fallbackIcon={circular ? <User aria-hidden /> : <Music aria-hidden />}
      onOpen={() => onOpen(f)}
    />
  ));
  // Icon only, flipping down/up.
  const toggle = (
    <Tooltip content={open ? "Show as a row" : "Show as a grid"}>
      <Button variant="ghost" size="sm" aria-expanded={open} aria-label={open ? "Show as a row" : "Show as a grid"} onClick={() => {
          capture();
          onOpenChange(!open);
        }}>
        {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
      </Button>
    </Tooltip>
  );
  return (
    <section aria-label="Browse" className="@container flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <ListsButton className="-mr-1 size-9 justify-center" />
        <div className="min-w-0 flex-1">
          <BrowseTabs items={items} field={field} onField={onField} />
        </div>
        {/* Always there and always works: a row or a grid on every tab, whatever the count (the open/closed choice is shared by all tabs, so a tab under the row limit had no way back from a grid). */}
        <div className="ml-auto shrink-0">{toggle}</div>
      </div>
      {tiles === 0 ? items.length > 0 && ( // an empty library says so itself, below
        <EmptyState icon={<LayoutGrid aria-hidden />} title="Nothing to group yet" description="No saved track has a value for this tag." />
      ) : (
        // One container for the row and the grid, so the cards stay and glide to their places (useFlip). The grid spreads to
        // both edges only with more cards than one row holds. pb-3 is the row's scrollbar lane.
        <ScrollArea
          ref={rowRef} orientation="horizontal" fade style={drawn.style}
          className={`${CARD} -mx-1 scroll-px-1 gap-x-3 [overflow-anchor:none] px-1 pb-3 ${open ? `grid grid-cols-[repeat(auto-fill,var(--card))] ${tiles > fit ? "justify-between" : "justify-start"}` : "flex snap-x"}`}
        >
          {cards}
          {canAdd && drawn.to >= tiles && (
            // Room for a count under the cover, so its name stands on the line of the other names.
            <div data-flip="~new" className={`${CARD_W} ${quiet ? "" : "[&_[role=listitem]>:first-child]:mb-cover-badge-reserve"}`}>
              <MediaCard title={`New ${kindLabel(field)}`} align="center" shape={circular ? "circle" : "square"} fallbackIcon={<Plus aria-hidden />} onSelect={() => openNewGroup(field)} />
            </div>
          )}
        </ScrollArea>
      )}
    </section>
  );
}

/** How many cards one line of the container holds (for the grid's spread); measured before the first frame is drawn. */
function useColumns(ref: RefObject<HTMLDivElement | null>, any: boolean) {
  const [n, setN] = useState(Infinity);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const card = el.querySelector<HTMLElement>("[data-flip]");
      if (!card) return;
      const c = getComputedStyle(el), gap = parseFloat(c.columnGap) || 0;
      const inner = el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
      setN(Math.max(1, Math.floor((inner + gap) / (card.offsetWidth + gap))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, any]);
  return n;
}

/** Card width, the same in the row and the open grid. On a phone 6rem, or less where a large Font Size leaves no room
 *  for three beside each other (two gaps of 0.75rem; 1px against rounding). */
const CARD = "[--card:min(6rem,(100cqw-1.5rem-1px)/3)] sm:[--card:9rem]";
const CARD_W = "w-(--card) shrink-0 snap-start";

/** Where the count sits on the cover: centred on the bottom edge, the same on square and round covers (user pick). */
const BADGE_PLACEMENT = "tab";

/** Track count as a small badge on the card's cover. As wide as it is tall for one or two digits. */
function CoverCount({ n }: { n: number }) {
  return (
    <Badge size="sm" tone="soft" className="min-w-[1.375rem] justify-center tabular-nums" aria-label={`${n} track${n === 1 ? "" : "s"}`}>
      {n}
    </Badge>
  );
}
