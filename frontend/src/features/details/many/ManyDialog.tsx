// Several songs looked up: what fits, what to check, what was not found; each in the list until Save or Discard.
import { RowWindow } from "@/app/RowWindow";
import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, ListX } from "lucide-react";
import { Badge, Button, Checkbox, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, EmptyState, ProgressRing, Tabs, TabsList, TabsTrigger } from "my-you-eye";
import { type LibraryItem, type PendingSong } from "@/api";
import { savedDelimiter } from "@/stores/downloadMeta";
import { useBackToClose } from "@/util/useBackToClose";
import { ModeList, Two } from "../Choices";
import { Cover } from "../DetailRows";
import { applied, coverOf, mineOfTrack, patchOf, summary } from "../plan";
import { SearchTab } from "../SearchTab";
import { TAB_BOX } from "../tall";
import { closeDetails, openInEditor } from "../window";
import { choosePending, discardPending, hasList, savePending, stopPending, usePending } from "./pending";
import { useCounts, useSongs, type Song, type Tab } from "./useSongs";

const TABS: [Tab, string][] = [["good", "Good"], ["check", "Check"], ["none", "Not Found"]];

const toSave = ({ s, item, rows }: Song) => {
  const was = mineOfTrack(item!);
  return { id: s!.id, payload: patchOf(was, applied(was, rows), item!.delimiter || savedDelimiter()), cover: coverOf(rows) };
};

function SongRow({ song, onOpen }: { song: Song; onOpen: () => void }) {
  const { s, name, rows, inImport } = song;
  return (
    <li className="flex min-w-0 items-center gap-3 py-1 pl-3">
      <Checkbox size="sm" checked={!inImport && !!s?.on} disabled={!canTick(song)} aria-label={name} onCheckedChange={(on) => void choosePending({ ids: [s!.id], on: on === true })} />
      <button type="button" className="focus-ring flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-ui text-fg" aria-label={`Open ${name}${inImport ? " in Import" : ""}`} onClick={onOpen}>
        <Cover src={song.cover} size="size-9" /><Two a={name} b={song.why || summary(rows)} />
        {inImport && <Badge size="sm" tone="soft" className="ml-auto shrink-0">In Import</Badge>}
        <span className="grid size-8 shrink-0 place-items-center"><ChevronRight aria-hidden className="size-4 text-muted" /></span>
      </button>
    </li>
  );
}

/** The song open in the editor is saved there. A server without lists of ticked songs has nothing to do with those not found. */
const canTick = (x: Song) => !x.inImport && (x.state !== "none" || hasList());

function List({ songs, onOpen }: { songs: Song[]; onOpen: (song: Song) => void }) {
  const mode = usePending((p) => p.mode);
  const { total, waiting, saving, stoppable } = useCounts();
  const [picked, setTab] = useState<Tab | null>(null);
  const [busy, setBusy] = useState(false);
  const of = (t: Tab) => songs.filter((x) => x.state === t);
  // Until a tab is pressed: the first with songs in it, once all are searched.
  const tab = picked ?? (waiting ? "good" : TABS.find(([t]) => of(t).length)?.[0] ?? "good");
  const list = of(tab), able = list.filter(canTick), on = able.filter((x) => x.s!.on).length;
  const ticked = songs.filter((x) => canTick(x) && x.s!.on), save = ticked.filter((x) => x.rows.some((r) => r.on));
  const drop = hasList() ? ticked.map((x) => x.s!.id) : songs.flatMap((x) => (x.s ? [x.s.id] : []));
  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    const done = await fn();
    setBusy(false);
    const { ids, saving: rest } = usePending.getState();
    if (done && ids.length === rest) closeDetails();
  };
  return (
    <div className={TAB_BOX}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="flex h-8 shrink-0 items-center gap-2.5 text-sm tabular-nums" aria-live="polite">
          {waiting ? <ProgressRing value={((total - waiting) / Math.max(1, total)) * 100} size="sm" label="Songs Searched" /> : <Check aria-hidden className="size-[1.125rem] text-success" />}
          <span>{waiting ? `${total - waiting} of ${total} songs searched` : `${total} song${total === 1 ? "" : "s"} searched`}</span>
          <Button type="button" variant="secondary" size="sm" className="ml-auto" disabled={hasList() ? !stoppable : !waiting} onClick={() => void stopPending()}>Stop</Button>
        </div>
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList fullWidth aria-label="Results">{TABS.map(([k, n]) => <TabsTrigger key={k} value={k}>{n} {of(k).length}</TabsTrigger>)}</TabsList>
        </Tabs>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
          <div className="mb-1 flex h-10 shrink-0 items-center gap-3 rounded-ui bg-secondary pl-3 pr-2 text-sm">
            <Checkbox
              size="sm" checked={on > 0 && on === able.length ? true : on ? "indeterminate" : false} disabled={!able.length} aria-label="Select all"
              onCheckedChange={() => void choosePending({ ids: able.map((x) => x.s!.id), on: on < able.length })}
            />
            <span className="tabular-nums">{on} of {able.length} selected</span>
            <ModeList mode={mode} disabled={tab === "none"} onChange={(m) => void choosePending({ mode: m })} />
          </div>
          {list.length
            ? <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain"><RowWindow as="ul" className="m-0 list-none p-0" items={list} row={(x) => <SongRow key={x.key} song={x} onOpen={() => onOpen(x)} />} /></div>
            : <div className="grid min-h-0 flex-1 place-items-center"><EmptyState icon={<ListX aria-hidden />} title={waiting ? "Nothing Here Yet" : "Nothing Here"} /></div>}
        </div>
      </div>
      <DialogFooter className="mt-4 shrink-0 flex-row items-center justify-end">
        <Button type="button" variant="ghost" disabled={busy || !!saving || !drop.length} onClick={() => void run(() => discardPending(drop))}>Discard{hasList() && drop.length ? ` ${drop.length}` : ""}</Button>
        <Button type="button" variant="primary" disabled={!save.length || (!hasList() && !!waiting)} loading={busy || !!saving} onClick={() => void run(() => savePending(save.map(toSave)))}>Save{save.length ? ` ${save.length}` : ""}</Button>
      </DialogFooter>
    </div>
  );
}

export function ManyDialog() {
  const songs = useSongs();
  const mode = usePending((p) => p.mode);
  const [key, setKey] = useState<string | null>(null);
  const open = songs.find((x) => x.key === key && !x.inImport && x.s && x.item) as (Song & { s: PendingSong; item: LibraryItem }) | undefined;
  const back = () => setKey(null);
  useBackToClose(true, () => (open ? back() : closeDetails()));
  return (
    <Dialog open onOpenChange={(o) => !o && closeDetails()}>
      <DialogContent size="lg" aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()} onEscapeKeyDown={(e) => { if (open) { e.preventDefault(); back(); } }}>
        <DialogHeader>
          <DialogTitle className="flex min-w-0 items-center gap-2">
            {open && <Button type="button" variant="ghost" size="icon-sm" aria-label="Back to the list" className="-my-1 -ml-2 shrink-0" onClick={back}><ArrowLeft aria-hidden /></Button>}
            <span className="min-w-0 truncate">{open ? open.name : "Search Details"}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="@container flex min-w-0 flex-col">
          {open ? (
            <SearchTab
              key={open.s.id} verb="Use" mode={mode} picks={open.s.picks} had={open.s.found} mine={mineOfTrack(open.item, open.s.mine_cover)}
              song={{ title: open.item.title ?? "", subtitle: open.item.subtitle ?? "", artists: open.item.artists ?? [], length: Math.round(open.item.duration ?? 0), track: open.item.id }}
              onCancel={back} onTake={(_rows, _mine, picks, found) => { void choosePending({ ids: [open.s.id], on: true, picks: { mode, ...picks }, found }); back(); }}
            />
          ) : <List songs={songs} onOpen={(x) => (x.inImport ? openInEditor() : setKey(x.key))} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
