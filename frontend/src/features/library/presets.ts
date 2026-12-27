import type { PlaylistFilter, PlaylistSort } from "@/api";

export interface Preset {
  name: string;
  filters: PlaylistFilter[];
  sort: PlaylistSort;
}

/** Starting points: one fills the rules, the sort and the limit. */
export const PRESETS: Preset[] = [
  { name: "Most Played", filters: [{ field: "play_count", op: "gte", value: "5" }], sort: { field: "listened", dir: "desc", limit: 25 } },
  { name: "On Repeat", filters: [{ field: "recent_plays", op: "gte", value: "3" }], sort: { field: "recent_plays", dir: "desc", limit: 25 } },
  { name: "Recently Played", filters: [{ field: "last_played", op: "within", value: "2", unit: "w" }], sort: { field: "last_played", dir: "desc", limit: 50 } },
  {
    name: "Forgotten Favorites",
    filters: [{ field: "favorite", value: "yes" }, { field: "last_played", op: "not_within", value: "3", unit: "m" }],
    sort: { field: "play_count", dir: "desc" },
  },
  { name: "Never Played", filters: [{ field: "last_played", op: "never", value: "" }], sort: { field: "created_at", dir: "desc" } },
  { name: "Often Skipped", filters: [{ field: "skips", op: "gte", value: "3" }], sort: { field: "skips", dir: "desc" } },
];
