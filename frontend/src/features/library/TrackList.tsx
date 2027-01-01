import { moved, showNow } from "@/app/showNow";
import { APP_BUILD } from "@/app/appBuild";
import type { SelectionKind } from "@/stores/selection";
import { isPhoneLibrary } from "@/api/server";
import { NO_FOLDER_PICKER, usePickers } from "@/api/local/pickers";
import { openConnect } from "@/app/connect";
import { useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, Skeleton, SortableHandle } from "my-you-eye";
import { ReorderList } from "@/app/ReorderList";
import { RowWindow } from "@/app/RowWindow";
import { Heart, ListMusic, Music, SearchX } from "lucide-react";
import { reorderPlaylistTracks, type LibraryItem, type PlaylistDetail, type PlaylistSummary } from "@/api";
import { toastError } from "@/app/toast";
import { firstFolder } from "./firstFolder";
import { useRoute } from "@/app/router";
import { useMusicFolder } from "./phoneFolders";
import { paths } from "./route";
import { useListUi } from "@/stores/libraryUi";
import { playlistKey } from "./data";
import { TrackRow } from "./TrackRow";
import type { Visible } from "./useVisible";
import { trackKey } from "@/util/trackKey";

export function TrackListSkeleton() {
  return (
    <div className="flex w-full flex-col gap-1" aria-busy="true" aria-label="Loading tracks">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-1.5">
          <Skeleton shape="rect" className="size-12 shrink-0" />
          {/* Spans the row like a track (title, details, length at the end), so it follows the toolbar's width. */}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton shape="text" />
            <Skeleton shape="text" width="55%" />
          </div>
          <Skeleton shape="text" className="w-10 shrink-0" />
        </div>
      ))}
    </div>
  );
}

interface Props {
  v: Visible;
  /** Resolved tracks in the whole library (zero-state check). */
  libraryCount: number;
  contextLabel: string;
  manualPlaylists: PlaylistSummary[];
  /** The selection bar's actions for this list (selection.ts). */
  selectKind?: SelectionKind;
  /** A manual playlist being reordered (its header's menu): the rows show their drag handles. */
  reordering?: boolean;
}

function Zero({ v, libraryCount }: Pick<Props, "v" | "libraryCount">) {
  const { go } = useRoute();
  const qc = useQueryClient();
  const { clearList } = useListUi();
  const canChoose = usePickers((p) => p.folder);
  const folder = useMusicFolder(libraryCount === 0 && isPhoneLibrary());
  if (libraryCount === 0 && isPhoneLibrary()) {
    if (folder === undefined) return null; // whether there is one is known a moment later
    if (folder) {
      const held = folder.count > 0;
      return (
        <EmptyState
          icon={<Music aria-hidden />}
          title={held ? "Your library is empty" : `No music in "${folder.name}" yet`}
          description={held ? `The songs in "${folder.name}" wait in Unresolved.` : "Import songs, or connect to an Ametone server."}
          action={
            <span className="flex flex-wrap justify-center gap-2">
              {held ? <Button variant="primary" onClick={() => go(paths.unresolved)}>Go to Unresolved</Button> : <Button variant="primary" onClick={() => go("import")}>Import Files</Button>}
              <Button variant="secondary" onClick={openConnect}>Connect to a Server</Button>
            </span>
          }
        />
      );
    }
    // The Android app without a server: an invitation, never a wall.
    return (
      <EmptyState
        icon={<Music aria-hidden />}
        title="Your library is empty"
        description={canChoose ? "Choose the folder your music is in on this phone, or connect to an Ametone server." : `${NO_FOLDER_PICKER} Connect to an Ametone server to play your music.`}
        action={
          <span className="flex flex-wrap justify-center gap-2">
            {/* The phone's one Music Folder, the same as Settings › Library: picking another replaces it. */}
            <Button variant="primary" disabled={!canChoose} onClick={() => void firstFolder(qc)}>Choose Music Folder</Button>
            <Button variant="secondary" onClick={openConnect}>Connect to a Server</Button>
          </span>
        }
      />
    );
  }
  if (libraryCount === 0) {
    return (
      <EmptyState
        icon={<Music aria-hidden />}
        title="Your library is empty"
        description={APP_BUILD ? "Import audio files and they will show up here." : "Import a track and it will show up here."}
        action={APP_BUILD
          ? <Button variant="primary" onClick={() => go("import")}>Import Files</Button>
          : <Button variant="primary" onClick={() => go("import")}>Go to Import</Button>}
      />
    );
  }
  if (v.hiding && v.baseCount > 0) {
    return (
      <EmptyState
        icon={<SearchX aria-hidden />}
        title="No tracks match."
        description="Try a different search or remove a filter."
        action={
          <Button variant="secondary" onClick={clearList}>
            Clear Search and Filters
          </Button>
        }
      />
    );
  }
  if (v.favorites) return <EmptyState icon={<Heart aria-hidden />} title="No favorites yet" description="Press the heart on a track and it shows up here." />;
  if (v.playlist) {
    return v.playlist.kind === "manual" ? (
      <EmptyState icon={<ListMusic aria-hidden />} title="This playlist is empty" description="Open a track's menu and choose Add To." />
    ) : (
      <EmptyState icon={<ListMusic aria-hidden />} title="No tracks match this playlist's filters." description="Edit the playlist to change its filters." />
    );
  }
  return <EmptyState icon={<Music aria-hidden />} title="No tracks here" />;
}

/** The track rows. The page itself scrolls; of a long list only the rows near the screen are drawn (RowWindow). */
export function TrackList({ v, libraryCount, contextLabel, manualPlaylists, selectKind, reordering }: Props) {
  // Always the same function: the rows are drawn anew only for what they show themselves.
  const now = useRef(v.visible);
  useLayoutEffect(() => { now.current = v.visible; });
  const [list] = useState(() => () => now.current);
  if (v.visible.length === 0) return <Zero v={v} libraryCount={libraryCount} />;
  const pid = v.playlist?.kind === "manual" ? v.playlist.id : null;
  const row = (it: LibraryItem, i: number, leading?: React.ReactNode) => (
    <TrackRow
      key={it.id} item={it} list={list} index={i} contextLabel={contextLabel}
      manualPlaylists={manualPlaylists} inPlaylistId={pid} leading={leading} selectKind={selectKind} bare={!!leading}
    />
  );

  if (!reordering || !v.manualOrder || v.narrowed || !v.playlist) {
    return <RowWindow items={v.visible} row={row} className="flex min-w-0 flex-col gap-0.5" />;
  }

  const playlist = v.playlist;
  const reorder = async (from: number, to: number) => {
    const ids = moved(v.visible.map(trackKey), from, to);
    // Ids of tracks missing from the library keep their relative place after the visible ones.
    const shown = new Set(ids), hidden = playlist.track_ids.filter((id) => !shown.has(id));
    const next = [...ids, ...hidden];
    await showNow<PlaylistDetail>(
      playlistKey(playlist.id), () => ({ ...playlist, track_ids: next }),
      async () => void (await reorderPlaylistTracks(playlist.id, next)), () => toastError("Could not change the order"),
    );
  };

  return (
    <ReorderList
      label={`Tracks in ${playlist.name}`}
      items={v.visible}
      getKey={(it) => String(it.id)}
      getLabel={(it) => it.title || it.filename}
      onReorder={(f, t) => void reorder(f, t)}
      className="gap-0.5"
      renderItem={(it, { index, handleProps }) => row(it, index, <SortableHandle handleProps={handleProps} />)}
    />
  );
}
