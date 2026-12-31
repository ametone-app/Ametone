import { useHidden } from "@/app/minimal";
import { APP_BUILD } from "@/app/appBuild";
import { useState } from "react";
import { Heart, LayoutGrid, ListMusic, Plus, Smartphone, Trash2, TriangleAlert } from "lucide-react";
import { usePhoneFolders } from "./phoneFolders";
import { SharedGroup } from "@/features/share/SharedGroup";
import { SharedWithMeGroup } from "@/features/guest/SharedWithMeEntry";
import { Button, Drawer, DrawerContent, DrawerTitle, MediaRow, Separator, Tooltip } from "my-you-eye";
import { ReorderList } from "@/app/ReorderList";
import { EMPTY_LINE, GroupHeading } from "@/app/GroupHeading";
import { BuiltinEntry } from "./BuiltinEntry";
import { showLists, useLists } from "./lists";
import { useSwipeShut } from "./useSwipeShut";
import { PinnedEntry } from "./PinnedEntry";
import { movePin, usePins } from "./pins";
import { useQuery } from "@tanstack/react-query";
import { listTrash, type LibraryItem, type PlaylistDetail, type PlaylistSummary } from "@/api";
import { queryClient } from "@/app/queryClient";
import { useRoute } from "@/app/router";
import { useLibraryUi } from "@/stores/libraryUi";
import { useBackToClose } from "@/util/useBackToClose";
import { useIsMobile } from "@/util/useMediaQuery";
import { playlistKey, playlistsKey } from "./data";
import { dynamicTracks } from "./filter";
import { PlaylistEntry } from "./PlaylistEntry";
import { PlaylistForm } from "./PlaylistForm";
import { moveEntry } from "./playlistActions";
import { isListSource, paths, type Screen } from "./route";
import { useCanEdit, useFeature } from "@/app/configStore";

interface Props {
  screen: Screen;
  items: LibraryItem[];
  unresolvedCount: number;
  playlists: PlaylistSummary[];
  playlistsLoaded: boolean;
  /** Told the address before a pick opens it (LibraryView shows it without holding up the picker). */
  onPick: (path: string) => void;
}

type FormState = { open: false } | { open: true; playlist: PlaylistSummary | null };

/** Empty slot as wide as a playlist row's ⋮ button, so every row's count sits in one column. */
const ACTION_SLOT = <span aria-hidden className="block size-6 shrink-0" />;

const listsPanel = () => document.querySelector<HTMLElement>("[data-lists-panel]");
const shutLists = () => showLists(false);

export function SourcesSidebar({ screen, items, unresolvedCount, playlists, playlistsLoaded, onPick }: Props) {
  const quiet = useHidden("numbers");
  const { go } = useRoute();
  const mobile = useIsMobile();
  const panel = useLists((s) => s.open);
  useBackToClose(mobile && panel, shutLists);
  useSwipeShut(mobile && panel, listsPanel, shutLists);
  const [form, setForm] = useState<FormState>({ open: false });
  // A list header's "Edit playlist" opens the same form the sidebar uses.
  const editId = useLibraryUi((s) => s.editPlaylistId);
  const patchUi = useLibraryUi((s) => s.patch);
  const requested = editId ? (playlists.find((x) => x.id === editId) ?? null) : null;
  const shown: FormState = requested ? { open: true, playlist: requested } : form;
  const closeForm = () => {
    setForm({ open: false });
    if (editId) patchUi({ editPlaylistId: null });
  };
  const favCount = items.reduce((n, it) => n + (it.favorite ? 1 : 0), 0);
  const activePlaylist = screen.kind === "list" && screen.source.type === "playlist" ? screen.source.id : null;
  const folders = usePhoneFolders();
  const pins = usePins();
  const canEdit = useCanEdit();
  const trashHere = useFeature("trash") && (canEdit || APP_BUILD); // an older server without one shows none (api/compat.ts)
  // Its count, like every other built-in; the same query as the Trash page.
  const trashCount = useQuery({ queryKey: ["trash"], queryFn: () => listTrash(canEdit), enabled: trashHere }).data?.items.length;
  const hasTrash = trashHere && (canEdit || !!trashCount); // a listener: only their own phone's files, when there are any
  // A pinned group's page lights up its own row, not Browse.
  const pinnedOpen = screen.kind === "browse" && pins.some((p) => p.field === screen.field && p.value === screen.value);

  const open = (path: string) => {
    showLists(false);
    onPick(path);
    go(path);
  };

  const list = (
    <nav data-soft="" aria-label="Library sources" className="flex min-w-0 flex-col gap-1">
      <MediaRow
        size="sm" title="Browse" actions={ACTION_SLOT} fallbackIcon={<LayoutGrid aria-hidden />} meta={quiet ? undefined : items.length}
        active={isListSource(screen, "all") || (screen.kind === "browse" && !pinnedOpen)} onSelect={() => open(paths.all)}
      />
      <BuiltinEntry title="Favorites" icon={<Heart aria-hidden />} tracks={items.filter((it) => it.favorite)} keep={{ kind: "favorites", key: "favorites", name: "Favorites" }}>
        {(slot) => (
          <MediaRow
            size="sm" title="Favorites" actions={slot} fallbackIcon={<Heart aria-hidden />} meta={quiet ? undefined : favCount}
            active={isListSource(screen, "favorites")} onSelect={() => open(paths.favorites)}
          />
        )}
      </BuiltinEntry>
      {/* The phone's one Music Folder, a built-in, in the
          phone's library and beside a server. */}
      {APP_BUILD && folders.slice(-1).map((f) => (
        // eslint-disable-next-line no-restricted-syntax -- one
        <MediaRow
          key={f.key} size="sm" title="Music Folder" actions={ACTION_SLOT} fallbackIcon={<Smartphone aria-hidden />} meta={quiet ? undefined : f.count}
          active={screen.kind === "list" && screen.source.type === "folder" && screen.source.id === f.key} onSelect={() => open(paths.folder(f.key))}
        />
      ))}
      {/* Only while something waits there (LIB-26), and for those who may work on it. */}
      {canEdit && unresolvedCount > 0 && (
        <MediaRow
          size="sm" title="Unresolved" actions={ACTION_SLOT} fallbackIcon={<TriangleAlert aria-hidden />} meta={quiet ? undefined : unresolvedCount}
          active={screen.kind === "unresolved"} onSelect={() => open(paths.unresolved)}
        />
      )}
      {/* A thin line between the built-in sources and the playlists; each group below has a small heading, and New
          Playlist sits on the Playlists heading so the groups follow each other without a button between them. */}
      <Separator className="my-1" />
      <GroupHeading
        title="Playlists"
        action={
          <Tooltip content="New Playlist">
            <Button variant="ghost" size="icon-sm" aria-label="New Playlist" onClick={() => { showLists(false); setForm({ open: true, playlist: null }); }}>
              <Plus aria-hidden />
            </Button>
          </Tooltip>
        }
      />
      <ReorderList
        label="Playlists" dragFrom="row"
        items={playlists}
        getKey={(p) => p.id}
        getLabel={(p) => p.name}
        onReorder={(from, to) => void moveEntry(playlists, from, to)}
        className="gap-1"
        empty={
          playlistsLoaded ? (
            <p className={EMPTY_LINE}>
              <ListMusic aria-hidden className="size-4 shrink-0" />
              <span className="min-w-0 truncate">No playlists yet</span>
            </p>
          ) : null
        }
        renderItem={(p, { handleProps }) => (
          <PlaylistEntry
            playlist={p}
            count={p.kind === "dynamic" ? dynamicTracks(items, p.filters, p.sort).length : p.count}
            active={activePlaylist === p.id}
            handleProps={handleProps}
            onOpen={() => open(paths.playlist(p.id))}
          />
        )}
      />
      <SharedGroup current={screen.kind === "shared" ? screen.token : null} onOpen={(token) => open(paths.shared(token))} />
      {/* Links other people shared, saved on this device (W1): under your own Shared lists. */}
      <SharedWithMeGroup current={screen.kind === "link" ? screen.link : null} onOpen={(l) => open(paths.link(l))} />
      {pins.length > 0 && (
        <>
          <Separator className="my-1" />
          <GroupHeading title="Pinned" />
          <ReorderList
            label="Pinned Groups"
            dragFrom="row"
            items={pins}
            getKey={(p) => `${p.field}\u0000${p.value}`}
            getLabel={(p) => p.value}
            onReorder={movePin} className="gap-1"
            renderItem={(p, { handleProps }) => (
              <PinnedEntry
                pin={p} items={items} handleProps={handleProps}
                active={screen.kind === "browse" && screen.field === p.field && screen.value === p.value}
                onOpen={() => open(paths.facet(p.field, p.value))}
              />
            )}
          />
        </>
      )}
      {/* The very bottom, always there so the sidebar never jumps (the phone's own library has a Trash too). */}
      {hasTrash && (
        <>
          <Separator className="my-1" />
          <MediaRow
            size="sm" title="Trash" actions={ACTION_SLOT} fallbackIcon={<Trash2 aria-hidden />} meta={quiet ? undefined : trashCount}
            active={screen.kind === "trash"} onSelect={() => open(paths.trash)}
          />
        </>
      )}
    </nav>
  );

  return (
    <>
      {mobile ? (
        <Drawer open={panel} onOpenChange={showLists}>
          <DrawerContent side="left" size="sm" showClose={false} aria-describedby={undefined} data-lists-panel="" className="w-[80vw]">
            <DrawerTitle className="sr-only">Your Lists</DrawerTitle>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pt-4">{list}</div>
          </DrawerContent>
        </Drawer>
      ) : (
        <aside className="w-56 shrink-0">{list}</aside>
      )}
      {shown.open && (
        <PlaylistForm
          open
          onOpenChange={(o) => !o && closeForm()}
          playlist={shown.open ? shown.playlist : null}
          items={items}
          onSaved={(saved) => {
            // Into the sidebar's list from the server's answer (VIS-25): a manual playlist keeps its count.
            queryClient.setQueryData<{ items: PlaylistSummary[] }>(playlistsKey, (d) => {
              if (!d) return d;
              const had = d.items.find((x) => x.id === saved.id);
              const next = { ...saved, count: had?.count ?? 0 };
              return { ...d, items: had ? d.items.map((x) => (x.id === saved.id ? next : x)) : [...d.items, next] };
            });
            queryClient.setQueryData<PlaylistDetail>(playlistKey(saved.id), (d) => d && { ...d, ...saved, count: d.count });
            open(paths.playlist(saved.id));
          }}
        />
      )}
    </>
  );
}
