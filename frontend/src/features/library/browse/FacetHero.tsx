import { Image, Music, Pin, Share2, Trash2, User } from "lucide-react";
import type { LibraryItem } from "@/api";
import { useShareAvailable } from "@/features/share/available";
import { openShare } from "@/features/share/ShareDialog";
import { trackKey } from "@/util/trackKey";
import { useCrumbs } from "../crumbs";
import { ListHeader } from "../ListHeader";
import { useListStats } from "../listMeta";
import { togglePin, useIsPinned } from "../pins";
import { keptFacet } from "./FacetMenu";
import { facetName, isNone } from "./facets";
import { openGroupImage } from "./GroupDialog";
import { removeGroup, useCanKeepGroups, useCanPicture } from "./keptGroups";

interface Props {
  field: string;
  value: string;
  /** Resolved cover url (custom facet image or the first track's cover). */
  cover: string;
  /** Tracks currently on screen (after search/filters): the count and the Play list. */
  visible: LibraryItem[];
  /** The whole group (what a share of it holds). */
  all: LibraryItem[];
  /** The library is on its way: the numbers follow. */
  loading?: boolean;
}

/** Header of one group (an artist, album, genre...): the shared list header, with the group's own actions. */
export function FacetHero({ field, value, cover, visible, all, loading }: Props) {
  const canShare = useShareAvailable();
  const canEdit = useCanPicture(), removable = useCanKeepGroups();
  const stats = useListStats(all, loading);
  const c = useCrumbs();
  const pinned = useIsPinned(field, value);
  const none = isNone(value);
  const name = facetName(field, value);
  return (
    <ListHeader
      crumbs={[c.library, c.browse, c.field(field)]}
      title={name}
      stats={stats} days={all}
      cover={cover || null}
      round={field === "artist"}
      fallbackIcon={field === "artist" ? <User aria-hidden /> : <Music aria-hidden />}
      tracks={visible}
      keep={all.length || loading ? none ? { kind: "group", key: `${field}\u0000${value}`, name } : keptFacet(field, value) : undefined}
      // The built-in "No …" group is not pinned, shared or given a picture (facets.ts NONE).
      actions={none ? [] : [
        canShare && { label: "Share", icon: <Share2 aria-hidden />, disabled: !all.length, onSelect: () => openShare({ kind: "group", ref: `${field}\u0000${value}`, title: value, trackIds: all.map(trackKey) }) },
        { label: pinned ? "Unpin" : "Pin", icon: <Pin aria-hidden className={pinned ? "fill-current text-primary" : undefined} />, pressed: pinned, onSelect: () => togglePin({ field, value }) },
        canEdit && { label: "Change Image", short: "Image", icon: <Image aria-hidden />, onSelect: () => openGroupImage(field, value) },
      ]}
      danger={removable && !none ? { label: "Remove", icon: <Trash2 aria-hidden />, destructive: true, disabled: all.length > 0 || loading, onSelect: () => void removeGroup({ field, value }) } : null}
    />
  );
}
