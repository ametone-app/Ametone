import { ArrowDownToLine, ArrowUpDown, Heart, ListMusic, ListPlus, Pencil, Settings2, Trash2 } from "lucide-react";
import { DropdownMenuItem } from "my-you-eye";
import { playlistCoverUrl, type LibraryItem, type PlaylistDetail } from "@/api";
import { useRoute } from "@/app/router";
import { useOffline } from "@/features/offline/store";
import { useLibraryUi } from "@/stores/libraryUi";
import { BarButton, ListHeader, type Stat } from "./ListHeader";
import { StatsHeader } from "./StatsHeader";
import { FolderHeader } from "./FolderHeader";
import { useCrumbs } from "./crumbs";
import { useShareAvailable } from "@/features/share/available";
import { useListStats } from "./listMeta";
import { deletePlaylistHere } from "./playlistActions";
import { usePlaylistMenu } from "./playlistMenu";
import type { ListSource } from "./route";
import { fmtSize } from "@/util/format";

interface Props {
  source: ListSource;
  /** Tracks on screen (after search and filters): what Play and Shuffle play. */
  tracks: LibraryItem[];
  /** Every track of the list: the numbers. */
  all: LibraryItem[];
  /** Shows a playlist's drag handles; undefined while its order cannot be changed (sorted, searched, filtered). */
  onReorder?: () => void;
  playlist: PlaylistDetail | undefined;
  /** The tracks are on their way: the header is there already, its numbers follow (LIB-81). */
  loading?: boolean;
}

/** The shared list header for Favorites, On This Device and playlists (Browse has its cover row instead). */
export function SourceHeader({ source, tracks, all, playlist, onReorder, loading }: Props) {
  const { go } = useRoute();
  const stats = useListStats(all, loading, playlist?.count);
  const usage = useOffline((s) => s.usage);
  const canShare = useShareAvailable();
  const { library } = useCrumbs();
  if (source.type === "favorites") {
    return (
      <ListHeader
        crumbs={[library]} kind="Built-in" info="Every track you have hearted." title="Favorites" stats={stats} cover={null} fallbackIcon={<Heart aria-hidden />} tracks={tracks}
        keep={{ kind: "favorites", key: "favorites", name: "Favorites" }}
        share={canShare ? { kind: "favorites", ref: "", title: "Favorites" } : undefined}
      />
    );
  }
  if (source.type === "stats") return <StatsHeader tracks={tracks} all={all} />;
  if (source.type === "folder") return <FolderHeader id={source.id} tracks={tracks} all={all} loading={loading} />;
  if (source.type === "offline") {
    return (
      <ListHeader
        crumbs={[library]} kind="Built-in" info="Tracks this device keeps for listening without a connection. Keep a track or a list from its menu. Settings › Storage & Offline sets the space." title="Kept Offline" cover={null} fallbackIcon={<ArrowDownToLine aria-hidden />} tracks={tracks}
        stats={[stats[0]!, stats[1]!, { label: "Used", value: usage.kept + usage.auto ? fmtSize(usage.kept + usage.auto) : "" }]}
        middle={<BarButton label="Storage settings" onClick={() => go("settings")}><Settings2 aria-hidden /></BarButton>}
      />
    );
  }
  if (source.type !== "playlist") return null;
  // Opened before anything is known of it: the header's place is held.
  if (!playlist) return loading ? <ListHeader crumbs={[library, { label: "Playlists" }]} title={"\u00a0"} stats={stats} cover={null} fallbackIcon={<ListMusic aria-hidden />} tracks={[]} /> : null;
  return <PlaylistHeader playlist={playlist} tracks={tracks} all={all} stats={stats} onReorder={onReorder} loading={loading} />;
}

function PlaylistHeader({ playlist, tracks, all, stats, onReorder, loading }: Pick<Props, "tracks" | "all" | "onReorder" | "loading"> & { playlist: PlaylistDetail; stats: Stat[] }) {
  const canShare = useShareAvailable();
  const patch = useLibraryUi((s) => s.patch);
  const { library } = useCrumbs();
  const { sheet } = usePlaylistMenu(playlist, loading ? playlist.count : all.length);
  return (
    <ListHeader
      crumbs={[library, { label: "Playlists" }]}
      kind={playlist.kind === "dynamic" ? "Dynamic" : undefined}
      title={playlist.name}
      stats={stats}
      cover={playlist.has_cover ? playlistCoverUrl(playlist.id, playlist.updated_at, 300) : null}
      fallbackIcon={<ListMusic aria-hidden />}
      tracks={tracks}
      keep={{ kind: "playlist", key: playlist.id, name: playlist.name }}
      share={canShare ? { kind: "playlist", ref: playlist.id, title: playlist.name } : undefined}
      sheet={sheet}
      menu={
        <>
          <DropdownMenuItem onSelect={() => patch({ editPlaylistId: playlist.id })}><Pencil aria-hidden /> Edit Playlist</DropdownMenuItem>
          {/* A manual playlist takes tracks picked from the whole library; a dynamic one fills itself. */}
          {playlist.kind !== "dynamic" && <DropdownMenuItem onSelect={() => patch({ addToPlaylistId: playlist.id })}><ListPlus aria-hidden /> Add Tracks</DropdownMenuItem>}
          {playlist.kind !== "dynamic" && <DropdownMenuItem disabled={!onReorder} onSelect={onReorder}><ArrowUpDown aria-hidden /> Reorder</DropdownMenuItem>}
          <DropdownMenuItem destructive onSelect={() => void deletePlaylistHere(playlist)}>
            <Trash2 aria-hidden /> Delete Playlist
          </DropdownMenuItem>
        </>
      }
    />
  );
}
