import { RowWindow } from "@/app/RowWindow";
import { useLinkEnd, watchLinkEnd } from "./ending";
import { useEffect, useMemo, useState } from "react";
import { Clock, Heart, Music } from "lucide-react";
import { Alert, EmptyState, Spinner } from "my-you-eye";
import { trackPicture, type LibraryItem, type ShareBg } from "@/api";
import { serverFetch } from "@/api/server";
import { guestPath } from "@/app/guest";
import { listHeart } from "./listHeart";
import { fmtTotal } from "@/features/library/listMeta";
import { applyShareBackground } from "./background";
import { guestHeart, guestHeartList, serverHearts, useGuestHearts } from "./hearts";
import { FOLLOW_GUEST } from "@/features/share/follow";
import { ListHeader } from "@/features/library/ListHeader";
import { LibraryToolbar } from "@/features/library/LibraryToolbar";
import { useVisible } from "@/features/library/useVisible";
import { SharedRow } from "./SharedRow";
import { trackKey } from "@/util/trackKey";

interface ShareInfo {
  title: string;
  description: string;
  kind: "playlist" | "favorites" | "track";
  has_cover: boolean;
  cover_version: string;
  expires: number | null;
  allow_save: boolean;
  show_hearts: boolean;
  hearts: Record<string, number>;
  ends_at?: number | null;
  mine?: Record<string, boolean>;
  list?: { count: number; mine: boolean } | null;
  items: Partial<LibraryItem>[];
  background?: ShareBg;
  /** Its tracks come and go with their source (SHR-28). */
  follow?: boolean;
}

/** The share's tracks as library items (the player takes those); fields a guest never sees get empty values. */
const asItem = (x: Partial<LibraryItem>): LibraryItem => ({
  id: 0, track_id: "", title: "", album: "", albums: [], artists: [], genres: [], year: null, duration: 0,
  rel_path: "", filename: "", play_count: 0, last_played: null, favorite: false, unresolved: false, created_at: "",
  updated_at: "", custom_fields: {}, ...x,
});

function endsIn(expires: number | null): string {
  if (!expires) return "";
  const h = (expires * 1000 - Date.now()) / 3_600_000;
  if (h <= 0) return "ends now";
  if (h < 1) return `ends in ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `ends in ${Math.round(h)} h`;
  return `ends in ${Math.round(h / 24)} days`;
}

/** A Shared list for its guests: the list header, the toolbar (search, filter, sort, hearted), then the rows. Hearts
 *  count on the link; a row's menu queues it and saves the file when the link allows it. */
export function GuestView() {
  const [info, setInfo] = useState<ShareInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const mine = useGuestHearts((s) => s.mine);
  const list = useGuestHearts((s) => s.list);
  const { ended, gone } = useLinkEnd();

  useEffect(() => {
    serverFetch(guestPath("/api/info"))
      .then((r) => (r.ok ? (r.json() as Promise<ShareInfo>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        setInfo(d);
        void applyShareBackground(d.background);
        serverHearts(d);
        watchLinkEnd(d.ends_at);
      })
      .catch(() => setFailed(true));
  }, []);

  // `favorite` is this guest's heart, so the toolbar's heart shows the tracks they hearted.
  const items = useMemo(() => (info?.items ?? []).map((x) => asItem({ ...x, favorite: !!mine[trackKey(asItem(x))] })), [info, mine]);
  const v = useVisible({ type: "all" }, items, { ordered: true });

  if (failed || gone) return <EmptyState title="This link has ended." description="Ask whoever shared it for a new one." />;
  if (!info) return <div className="grid place-items-center py-20"><Spinner /></div>;
  const total = items.reduce((a, t) => a + (t.duration || 0), 0);
  const cover = info.has_cover
    ? guestPath(`/api/playlist-cover?v=${encodeURIComponent(info.cover_version)}&s=300`)
    : info.kind === "favorites" ? null : items[0] ? trackPicture(items[0], 300) || null : null;
  const left = endsIn(info.expires).replace(/^ends in /, "");

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-3">
      <ListHeader
        crumbs={[{ label: "Shared with You" }]} title={info.title} cover={cover} tracks={v.visible}
        info={info.follow ? FOLLOW_GUEST : undefined} live={info.follow ? FOLLOW_GUEST : undefined}
        fallbackIcon={info.kind === "favorites" ? <Heart aria-hidden className="fill-current" /> : <Music aria-hidden />}
        stats={[
          { label: "Tracks", value: String(items.length) },
          { label: "Length", value: fmtTotal(total) },
          { label: "Ends In", value: ended ? "Ended" : left || "No end", hl: !ended, inLine: ended || !!left, words: ended ? undefined : `Ends in ${left}` },
        ]}
        actions={[listHeart(list, () => void guestHeartList())]}
      />
      {ended && (
        <Alert variant="note" size="sm" icon={<Clock aria-hidden />} title="This link has ended">
          What you've already loaded plays until you close this page, but nothing new comes from the server.
        </Alert>
      )}
      {items.length > 1 && <LibraryToolbar items={items} v={v} playlistOrder orderLabel="Shared Order" guest />}
      <RowWindow as="ul" aria-label="Tracks" items={v.visible} className="m-0 flex list-none flex-col gap-1 p-0" row={(t, i) => <GuestRow key={trackKey(t)} t={t} list={v.visible} index={i} info={info} />} />
      {items.length > 0 && v.visible.length === 0 && <EmptyState title="No matching tracks" description="Clear the search or filters to see them all." />}
    </div>
  );
}

function GuestRow({ t, list, index, info }: { t: LibraryItem; list: LibraryItem[]; index: number; info: ShareInfo }) {
  const mine = useGuestHearts((s) => !!s.mine[trackKey(t)]);
  const count = useGuestHearts((s) => s.counts[trackKey(t)] ?? 0);
  return (
    <SharedRow
      t={t} list={list} index={index} title={info.title} file={info.allow_save ? guestPath(`/api/file/${t.id}`) : undefined}
      heart={info.show_hearts ? { mine, count, press: () => void guestHeart(t) } : undefined}
    />
  );
}
