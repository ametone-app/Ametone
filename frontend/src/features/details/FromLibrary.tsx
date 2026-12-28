// Copy From Library (IMP-94): a track of the library is chosen, then which of its details go into the editor's card.
import { useMemo, useState } from "react";
import { Check, ChevronDown, SearchX } from "lucide-react";
import { Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, EmptyState, Input, MediaRow, VirtualList } from "my-you-eye";
import { SearchMark } from "@/app/SearchMark";
import { artistText, trackPicture, trackTitle, type Answer, type LibraryItem, type SongChoices } from "@/api";
import { useLibrary } from "@/features/library/data";
import { useMeta } from "@/stores/downloadMeta";
import { useEditTrack } from "@/stores/editTrack";
import { fmtDuration } from "@/util/format";
import { trackKey } from "@/util/trackKey";
import { useBackToClose } from "@/util/useBackToClose";
import { ModeList, Two } from "./Choices";
import { pictureData, useCoverSize } from "./coverSize";
import { Cover, DetailRows } from "./DetailRows";
import { choose, mineOfTrack, rowsOf, withMode } from "./plan";
import { mineOfEditor, takeIntoEditor } from "./take";
import { TAB_BOX } from "./tall";
import { closeDetails } from "./window";

/** A small MediaRow with two lines, and the gap under it. */
const ROW_REM = 3.25;
/** What names one song and no other: taken only when ticked by hand. */
const ASKED = new Set(["Cover", "Title", "Subtitle"]);
const NO_NAMES = {};
const under = (it: LibraryItem) => [artistText(it), it.albums?.length ? it.albums.join(", ") : it.album, it.duration ? fmtDuration(it.duration) : ""].filter(Boolean).join(" · ");
const wordsIn = (it: LibraryItem) => [it.title, it.subtitle, ...(it.artists ?? []), it.album, ...(it.albums ?? [])].filter(Boolean).join(" ").toLowerCase();

/** A track's details as the answers of the one source there is; what it does not have is not among them. */
function answersOf(it: LibraryItem): Record<string, Answer[]> {
  const m = mineOfTrack(it), out: Record<string, Answer[]> = {};
  const put = (field: string, v: string | string[]) => { if (v.length) out[field] = [{ v, s: [] }]; };
  put("Title", m.title.trim());
  put("Subtitle", m.subtitle.trim());
  put("Artist", m.artists);
  put("Album", m.albums);
  put("Year", m.year.trim());
  put("Genre", m.genres);
  for (const t of m.tags) put(t.key, t.values);
  return out;
}

function Choose({ q, onQ, onPick }: { q: string; onQ: (q: string) => void; onPick: (it: LibraryItem) => void }) {
  const { items, status } = useLibrary();
  const own = useEditTrack((s) => s.editing?.detail.id);
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((it) => it.id !== own && !it.missing && (!words.length || words.every((w) => wordsIn(it).includes(w))));
  }, [items, own, q]);
  const rowHeight = ROW_REM * parseFloat(getComputedStyle(document.documentElement).fontSize); // follows Interface Size
  return (
    <div className={TAB_BOX}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <Input
          size="md" value={q} placeholder="Find a track" aria-label="Find a track" autoComplete="off" autoFocus={!matchMedia("(hover: none)").matches}
          leading={<SearchMark text={q} onClear={() => onQ("")} />} onChange={(e) => onQ(e.target.value)}
        />
        {shown.length === 0 && status !== "pending" ? (
          <div className="grid min-h-0 flex-1 place-items-center">
            {status === "error"
              ? <EmptyState icon={<SearchX aria-hidden />} title="Library Unavailable" description="The server did not answer. Close this and try again." />
              : <EmptyState icon={<SearchX aria-hidden />} title={q.trim() ? "No Matching Tracks" : "No Other Tracks Yet"} description={q.trim() ? "Try a different title, artist or album." : "Tracks in your library show here."} />}
          </div>
        ) : (
          <VirtualList
            key={q} className="min-h-0 flex-1" items={shown} rowHeight={rowHeight} getKey={trackKey}
            renderRow={(it: LibraryItem) => <MediaRow size="sm" title={trackTitle(it)} titleSuffix={it.subtitle || undefined} subtitle={artistText(it)} cover={trackPicture(it, 96)} onSelect={() => onPick(it)} />}
          />
        )}
      </div>
      <DialogFooter className="mt-4 shrink-0 flex-row items-center justify-end">
        <Button type="button" variant="ghost" onClick={closeDetails}>Cancel</Button>
        <Button type="button" variant="primary" disabled>Use</Button>
      </DialogFooter>
    </div>
  );
}

function Take({ from, picks, onPicks, onBack }: { from: LibraryItem; picks: SongChoices; onPicks: (p: SongChoices) => void; onBack: () => void }) {
  const m = useMeta(), cover = useCoverSize(m.thumbSrc);
  const editing = useEditTrack((s) => s.editing);
  const picture = trackPicture(from), size = useCoverSize(picture), thumb = trackPicture(from, 96);
  const [busy, setBusy] = useState(false);
  const answers = useMemo(() => answersOf(from), [from]);
  const same = !m.thumbBase64 && !!from.cover_hash && editing?.detail.cover_hash === from.cover_hash;
  const all: Record<string, Answer[]> = size ? { ...answers, Cover: [{ v: "cover", s: [], w: size[0], h: size[1], thumb, same }] } : answers;
  const mode = picks.mode ?? "fill", rows = rowsOf({ answers: all }, { ...mineOfEditor(m), cover }, mode, picks, NO_NAMES, [], ASKED);
  const n = rows.filter((r) => r.on).length;
  const use = async () => {
    setBusy(true);
    if (await takeIntoEditor(rows, () => pictureData(picture))) closeDetails();
    else setBusy(false);
  };
  return (
    <div className={TAB_BOX}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <button
          type="button" data-match aria-label={`${trackTitle(from)}: choose another track`} onClick={onBack}
          className="focus-ring flex min-w-0 cursor-pointer items-center gap-3 rounded-ui bg-secondary px-3 py-2.5 text-fg"
        >
          <Cover src={thumb} /><Two strong a={trackTitle(from)} b={under(from)} /><ChevronDown aria-hidden className="size-4 shrink-0 text-muted" />
        </button>
        <div className="flex h-10 shrink-0 items-center gap-2.5 rounded-ui bg-secondary pl-3 pr-2 text-sm">
          <Check aria-hidden className="size-[1.125rem] shrink-0 text-success" /><span className="truncate">From this track</span>
          <ModeList mode={mode} wins="The other track wins" onChange={(to) => onPicks(withMode(picks, to))} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ maskImage: "linear-gradient(to bottom, #000 calc(100% - 1.5rem), transparent)" }}>
          <DetailRows track rows={rows} keys={[]} onChoose={(f, c) => onPicks(choose(picks, f, c))} onName={() => {}} />
        </div>
      </div>
      <DialogFooter className="mt-4 shrink-0 flex-row items-center justify-end">
        <Button type="button" variant="ghost" onClick={closeDetails}>Cancel</Button>
        <Button type="button" variant="primary" disabled={!n} loading={busy} onClick={() => void use()}>Use{n ? ` ${n}` : ""}</Button>
      </DialogFooter>
    </div>
  );
}

export function FromLibrary() {
  const [q, setQ] = useState("");
  const [from, setFrom] = useState<LibraryItem | null>(null);
  const [picks, setPicks] = useState<SongChoices>({});
  const back = () => setFrom(null);
  useBackToClose(true, () => (from ? back() : closeDetails()));
  return (
    <Dialog open onOpenChange={(o) => !o && closeDetails()}>
      <DialogContent
        size="lg" aria-describedby={undefined} onOpenAutoFocus={(e) => { if (matchMedia("(hover: none)").matches) e.preventDefault(); }}
        onEscapeKeyDown={(e) => { if (from) { e.preventDefault(); back(); } }}
      >
        <DialogHeader><DialogTitle>Copy From Library</DialogTitle></DialogHeader>
        <div className="@container flex min-w-0 flex-col">
          {from
            ? <Take key={from.id} from={from} picks={picks} onPicks={setPicks} onBack={back} />
            : <Choose q={q} onQ={setQ} onPick={(it) => { setPicks((p) => ({ mode: p.mode })); setFrom(it); }} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
