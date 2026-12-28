// The songs of the list with what each would get: the server's, and the one open in the editor (LIB-75).
import { useMemo } from "react";
import { useStore } from "zustand";
import { trackTitle, type LibraryItem, type PendingSong } from "@/api";
import { useLibrary } from "@/features/library/data";
import { listCover } from "@/features/offline/pictureStore";
import { useMeta } from "@/stores/downloadMeta";
import { useCoverSize } from "../coverSize";
import { useEditorSearch } from "../editorSong";
import { useTagNames } from "../names";
import { mineOfTrack, rowsOf, type DetailRow } from "../plan";
import { mineOfEditor } from "../take";
import type { Search } from "../useSearch";
import { usePending } from "./pending";

export type Tab = "good" | "check" | "none";
export interface Song {
  key: string;
  name: string;
  cover: string;
  state: Tab;
  why: string;
  rows: DetailRow[];
  /** The server's entry and its track; the editor's own song has none. */
  s?: PendingSong;
  item?: LibraryItem;
  inImport: boolean;
}

const NONE = { getState: () => null, getInitialState: () => null, subscribe: () => () => {} };

/** The editor's search, as far as it belongs in the list: `busy`, or what it found. */
export function useEditorEntry(): { id: number | null; search: Search | null } {
  const { id, search } = useEditorSearch();
  const st = useStore(search?.store ?? NONE) as Search | null;
  return { id, search: st && st.phase !== "blank" ? st : null };
}

/** How many songs the list has, and how many of them are not answered yet, the editor's among them. */
export function useCounts() {
  const { ids, songs, waiting, saving } = usePending();
  const { id, search } = useEditorEntry();
  const twin = id !== null ? songs[id] : undefined;
  const twinWaits = !!search && !!twin && (twin.state === "waiting" || twin.state === "searching");
  return {
    total: ids.length + (search && !twin ? 1 : 0),
    waiting: waiting - (twinWaits ? 1 : 0) + (search?.phase === "busy" ? 1 : 0),
    saving, onServer: ids.length, stoppable: ids.some((x) => songs[x]?.state === "waiting"),
  };
}

export function useSongs(): Song[] {
  const p = usePending();
  const { items } = useLibrary();
  const { names, keys } = useTagNames();
  const { id: open, search } = useEditorEntry();
  const m = useMeta();
  const size = useCoverSize(m.thumbSrc);
  return useMemo(() => {
    const at = new Map(items.map((t) => [t.id, t]));
    const list = p.ids.flatMap((id): Song[] => {
      const s = p.songs[id], item = at.get(id);
      if (!s || !item || (id === open && search) || !["good", "check", "none"].includes(s.state)) return [];
      return [{ key: String(id), name: trackTitle(item), cover: listCover(item), state: s.state as Tab, why: s.why, rows: rowsOf(s.found ?? null, mineOfTrack(item, s.mine_cover), p.mode, s.picks, names, keys), s, item, inImport: id === open }];
    });
    if (search?.phase === "done" && search.found) {
      const mine = { ...mineOfEditor(m), cover: search.mineCover ?? size };
      list.unshift({ key: "editor", name: m.title || search.text, cover: m.thumbSrc, state: search.found.state, why: search.found.why, rows: rowsOf(search.found, mine, "fill", search.picks, names, keys), inImport: true });
    }
    return list;
  }, [p, items, names, keys, open, search, m, size]);
}
