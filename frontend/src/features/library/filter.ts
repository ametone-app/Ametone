// Filter / sort engine over the one `GET /library` payload.
import type { LibraryItem, PlaylistFilter, PlaylistSort } from "@/api";
import { fmtTotal } from "./listMeta";
import { LISTENING_FIELDS, matchRule, ruleFieldLabel } from "./rules";

/** Fields that sort as numbers. */
export const NUMERIC_SORT = new Set(["year", "duration", "play_count", "listened", "skips", "recent_plays"]);

/** New tracks and newly changed ones first: a track's `updated_at` moves on every edit of its
 *  details, cover or audio, never on plays or Favorites. */
export const DEFAULT_SORT = "updated_at";
/** Pseudo sort field of a manual playlist: the order of its `track_ids`. */
export const PLAYLIST_ORDER = "playlist_order";
/** Sort field of a dynamic playlist: an order of its own every day. */
export const RANDOM = "random";

export const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "updated_at", label: "Last Changed" },
  { value: "created_at", label: "Date Added" },
  { value: "title", label: "Title" },
  { value: "subtitle", label: "Subtitle" },
  { value: "artist", label: "Artist" },
  { value: "album", label: "Album" },
  { value: "year", label: "Year" },
  { value: "duration", label: "Duration" },
];
// Plays, Last Played and the other listening fields are their own picker group (rules.ts LISTENING_FIELDS).

const customValue = (it: LibraryItem, key: string): string => {
  const v = it.custom_fields?.[key];
  return Array.isArray(v) ? v.join(" ") : (v ?? "");
};

export function fieldText(it: LibraryItem, field: string): string {
  switch (field) {
    case "title": return it.title || "";
    case "subtitle": return it.subtitle || "";
    case "artist": return (it.artists || []).join(" ");
    case "genre": return (it.genres || []).join(" ");
    case "album": return (it.albums?.length ? it.albums : [it.album || ""]).join(" ");
    case "year": return it.year != null ? String(it.year) : "";
    case "duration": return it.duration != null ? String(it.duration) : "";
    case "created_at": return it.created_at || "";
    case "updated_at": return it.updated_at || it.created_at || "";
    case "play_count": return it.play_count != null ? String(it.play_count) : "0";
    case "listened": return String(it.listened || 0);
    case "skips": return String(it.skips || 0);
    case "recent_plays": return String(it.recent_plays || 0);
    case "last_played": return it.last_played || "";
    case "favorite": return it.favorite ? "true" : "";
    case "composer": return customValue(it, "Composer") || customValue(it, "composer");
    default: return customValue(it, field);
  }
}

const BASE_FIELDS = ["title", "subtitle", "artist", "genre", "album", "year", "duration", "composer", "created_at", "updated_at", "favorite"];

/** Built-in filter fields plus every custom key in the library (case-insensitive de-dupe). */
export function fieldOptions(items: LibraryItem[]): string[] {
  const seen = new Set(BASE_FIELDS.map((f) => f.toLowerCase()));
  const fields = [...BASE_FIELDS];
  for (const it of items) {
    for (const k of Object.keys(it.custom_fields || {})) {
      if (!seen.has(k.toLowerCase())) {
        seen.add(k.toLowerCase());
        fields.push(k);
      }
    }
  }
  return fields;
}

export const fieldLabel = ruleFieldLabel;

/** Custom tag keys in the library, minus any that shadow a built-in field (case-insensitive), sorted A–Z. */
export function customKeys(items: LibraryItem[], builtIn: readonly string[]): string[] {
  const taken = new Set(builtIn.map((f) => f.toLowerCase()));
  const keys = new Map<string, string>();
  for (const it of items) {
    for (const k of Object.keys(it.custom_fields || {})) {
      if (!taken.has(k.toLowerCase()) && !keys.has(k.toLowerCase())) keys.set(k.toLowerCase(), k);
    }
  }
  return [...keys.values()].sort((a, b) => a.localeCompare(b));
}

/** Picker groups for a field choice: the built-in fields, then the custom tags folded behind one row. */
export function fieldGroups(builtIn: { value: string; label: string }[], items: LibraryItem[], listening = false) {
  const custom = customKeys(items, [...builtIn.map((o) => o.value), ...LISTENING_FIELDS.map((o) => o.value)]);
  return [
    { options: builtIn },
    ...(listening ? [{ label: "Listening", options: LISTENING_FIELDS }] : []),
    ...(custom.length ? [{ label: "Custom Tags", collapsible: true, options: custom.map((k) => ({ value: k, label: fieldLabel(k) })) }] : []),
  ];
}

/** Built-in filter fields as picker options. */
export const FILTER_OPTIONS = BASE_FIELDS.map((f) => ({ value: f, label: fieldLabel(f) }));

/** AND of every rule (rules.ts; a rule without `op` is the old case-insensitive "contains"). */
export function passesChips(it: LibraryItem, chips: readonly PlaylistFilter[] | undefined): boolean {
  return (chips ?? []).every((f) => matchRule(it, f, fieldText));
}

/** A dynamic playlist's tracks: its rules, then its saved sort and limit (none saved: library order, every match). */
export function dynamicTracks(items: LibraryItem[], filters: readonly PlaylistFilter[], sort: PlaylistSort | undefined): LibraryItem[] {
  const any = sort?.match === "any" && filters.length > 0;
  const hits = items.filter((it) => (any ? filters.some((f) => matchRule(it, f, fieldText)) : passesChips(it, filters)));
  const sorted = sort?.field === RANDOM ? shuffled(hits) : sort?.field ? applySort(hits, sort.field, sort.dir === "asc" ? 1 : -1) : hits;
  return limited(sorted, sort);
}

/** An order that stays for the day and is another one the next (`_shuffled` in shares.py gives the same). */
export function shuffled(items: LibraryItem[], day = new Date().toLocaleDateString("en-CA")): LibraryItem[] {
  const bytes = new TextEncoder();
  const keyed = items.map((it) => {
    const id = String(it.track_id || it.youtube_id || it.id);
    let h = 2166136261;
    for (const c of bytes.encode(`${day}:${id}`)) h = Math.imul(h ^ c, 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return { it, id, h: (h ^ (h >>> 13)) >>> 0 };
  });
  return keyed.sort((a, b) => a.h - b.h || (a.id < b.id ? -1 : 1)).map((k) => k.it);
}

/** The first so many tracks, or as many as fit into the minutes (one at least). */
function limited(items: LibraryItem[], sort: PlaylistSort | undefined): LibraryItem[] {
  if (!sort?.minutes) return sort?.limit ? items.slice(0, sort.limit) : items;
  let room = sort.minutes * 60;
  const end = items.findIndex((it, i) => (room -= it.duration || 0) < 0 && i > 0);
  return end < 0 ? items : items.slice(0, end);
}

export function applyFilters(items: LibraryItem[], q: { search: string; favOnly: boolean; filters: PlaylistFilter[] }) {
  const needle = q.search.toLowerCase();
  return items.filter((it) => {
    if (q.favOnly && !it.favorite) return false;
    if (needle) {
      const hay = [it.title, it.subtitle ?? "", (it.artists || []).join(" "), (it.genres || []).join(" "), it.album].join(" ").toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return passesChips(it, q.filters);
  });
}

/** A custom key sorts as numbers when every value it has is a number ("2", "10" in number order, not text order). */
export function isNumericField(items: LibraryItem[], field: string): boolean {
  let any = false;
  for (const it of items) {
    const v = fieldText(it, field).trim();
    if (!v) continue;
    if (!Number.isFinite(Number(v))) return false;
    any = true;
  }
  return any;
}

export function applySort(items: LibraryItem[], field: string, dir: 1 | -1): LibraryItem[] {
  const numeric =
    NUMERIC_SORT.has(field) ||
    (!SORT_OPTIONS.some((o) => o.value === field) && isNumericField(items, field));
  return items.slice().sort((a, b) => {
    const va = fieldText(a, field);
    const vb = fieldText(b, field);
    // Most tracks have no subtitle: they go last both ways.
    if (field === "subtitle" && !va !== !vb) return va ? -1 : 1;
    if (numeric) return ((parseFloat(va) || 0) - (parseFloat(vb) || 0)) * dir;
    return va.localeCompare(vb) * dir;
  });
}

/** Row tooltip: "Added YYYY-MM-DD · N plays · Last played YYYY-MM-DD". */
export function statsTooltip(it: LibraryItem): string {
  const bits: string[] = [];
  if (it.created_at) bits.push(`Added ${String(it.created_at).slice(0, 10)}`);
  const n = it.play_count || 0;
  bits.push(`${n} play${n === 1 ? "" : "s"}`);
  if ((it.listened || 0) >= 60) bits.push(`${fmtTotal(it.listened || 0)} listened`);
  if (it.last_played) bits.push(`Last played ${String(it.last_played).slice(0, 10)}`);
  return bits.join("  ·  ");
}
