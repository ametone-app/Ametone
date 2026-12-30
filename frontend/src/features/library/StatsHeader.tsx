import { useState } from "react";
import { ListEnd, ListPlus } from "lucide-react";
import { createPlaylist, type LibraryItem } from "@/api";
import { useRoute } from "@/app/router";
import { toastInfo } from "@/app/toast";
import { toastFail } from "@/app/toastFail";
import { enqueue } from "@/features/player";
import { StoryIcon } from "@/features/stats/stories/look";
import { useStatsList } from "@/features/stats/statsList";
import { addItemToPlaylist, rememberNewPlaylist } from "./trackActions";
import { ListHeader } from "./ListHeader";
import { useListStats } from "./listMeta";
import { paths } from "./route";

/** A list opened from the Stats tab: forgotten when left, unless saved as a playlist. */
export function StatsHeader({ tracks, all }: { tracks: LibraryItem[]; all: LibraryItem[] }) {
  const { go } = useRoute();
  const list = useStatsList((s) => s.list);
  const stats = useListStats(all);
  const [saving, setSaving] = useState(false);
  if (!list) return null;
  const save = async () => {
    setSaving(true);
    try {
      const p = await createPlaylist({ name: list.title, kind: "manual" });
      rememberNewPlaylist(p);
      for (const it of tracks) await addItemToPlaylist(p.id, it);
      toastInfo("Saved as a playlist");
      go(paths.playlist(p.id));
    } catch (e) {
      toastFail("Could not save the playlist", "Save as playlist failed", e);
    } finally {
      setSaving(false);
    }
  };
  return (
    <ListHeader
      crumbs={[{ label: "Stats", onClick: () => go("stats") }, { label: list.section }]} title={list.title} cover={null} fallbackIcon={<StoryIcon name={list.icon} />} tracks={tracks}
      sub={list.detail} stats={stats.filter((x) => x.label !== "Size")} days={all}
      actions={[
        { label: "Save as Playlist", short: saving ? "Saving…" : "Save", icon: <ListPlus aria-hidden />, disabled: saving, onSelect: () => void save() },
        { label: "Add to Queue", short: "Queue", icon: <ListEnd aria-hidden />, onSelect: () => enqueue(...tracks) },
      ]}
    />
  );
}
