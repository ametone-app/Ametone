// A dynamic playlist's order and limit in words.
import type { LibraryItem, PlaylistSort } from "@/api";
import { fieldLabel, isNumericField, RANDOM } from "./filter";
import { fieldKind } from "./rules";

/** What the two directions of a field are called: [highest first, lowest first]. */
export function directions(field: string, items: LibraryItem[]): [string, string] {
  if (field === "duration") return ["Longest first", "Shortest first"];
  const kind = field === "year" ? "date" : fieldKind(field);
  if (kind === "date") return ["Newest first", "Oldest first"];
  if (kind === "number" || kind === "duration") return ["Most first", "Least first"];
  return isNumericField(items, field) ? ["Highest first", "Lowest first"] : ["Z to A", "A to Z"];
}

/** Words start at A, everything else with the highest. */
export const firstDir = (field: string, items: LibraryItem[]): "asc" | "desc" => (directions(field, items)[1] === "A to Z" ? "asc" : "desc");

export function sortText(sort: PlaylistSort, items: LibraryItem[]): string {
  if (!sort.field) return "Library order";
  if (sort.field === RANDOM) return "Random, new every day";
  const word = directions(sort.field, items)[sort.dir === "asc" ? 1 : 0];
  return `${fieldLabel(sort.field)}, ${/^[AZ] to/.test(word) ? word : word.toLowerCase()}`;
}

export const limitText = (s: PlaylistSort): string =>
  s.minutes ? `${s.minutes} minute${s.minutes === 1 ? "" : "s"}` : s.limit ? `${s.limit} track${s.limit === 1 ? "" : "s"}` : "No limit";
