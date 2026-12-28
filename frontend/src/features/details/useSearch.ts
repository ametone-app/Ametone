import { useEffect, useState } from "react";
import { create } from "zustand";
import { detailsStatus, startDetails, stopDetails, type CoverSize, type DetailsFound, type SongAsked, type SongChoices } from "@/api";
import { toastFail } from "@/app/toastFail";

export interface Search {
  /** blank: no title to search with. */
  phase: "blank" | "busy" | "done";
  /** How many of the three sources have answered. */
  done: number;
  /** What is known; while busy, what has come so far. */
  found: DetailsFound | null;
  /** The size of the library track's own picture, as the server sees it. */
  mineCover?: CoverSize;
  /** The words in the search field, and what was chosen. */
  text: string;
  picks: SongChoices;
  /** The editor took over what was found. */
  used?: boolean;
}

const ASK_MS = 500;
export const wordsOf = (s: SongAsked) => [s.title, s.subtitle, ...s.artists].map((x) => x.trim()).filter(Boolean).join(" ");

/** What the window needs of a search, wherever it runs. */
export interface SearchControl extends Search {
  /** Search anew: as asked first, with typed words, or with another match. */
  run: (more?: Partial<SongAsked>) => void;
  setText: (text: string) => void;
  setPicks: (to: (p: SongChoices) => SongChoices) => void;
}

/** One song's search, going on without the window; a new search drops the one before. */
function newSearch(song: SongAsked, had?: DetailsFound, picks: SongChoices = {}) {
  const store = create<Search>(() => ({ phase: had ? "done" : song.title.trim() ? "busy" : "blank", done: had ? 3 : 0, found: had ?? null, text: wordsOf(song), picks }));
  let seq = 0, job = "", begun = !!had || !song.title.trim();
  const stop = () => {
    seq++;
    if (job) void stopDetails(job).catch(() => {});
    job = "";
  };
  const run = async (asked: SongAsked, more: Partial<SongAsked> = {}) => {
    stop();
    const me = seq;
    store.setState((s) => ({ phase: "busy", done: 0, found: null, used: false, picks: { mode: s.picks.mode } }));
    try {
      const { id } = await startDetails({ ...asked, ...more });
      if (me !== seq) return void stopDetails(id).catch(() => {});
      job = id;
      for (;;) {
        await new Promise((r) => setTimeout(r, ASK_MS));
        if (me !== seq) return;
        const st = await detailsStatus(id);
        if (me !== seq) return;
        store.setState({ phase: st.result ? "done" : "busy", done: st.done, found: st.result ?? st.so_far ?? null, mineCover: st.mine_cover });
        if (st.result) return;
      }
    } catch (e) {
      if (me !== seq) return;
      store.setState({ phase: "done", found: { state: "none", why: "No source answered", match: null, matches: [], answers: {}, failed: [] } });
      toastFail("Could not search", "Search Details failed", e);
    }
  };
  const begin = () => { if (!begun) { begun = true; void run(song); } };
  return { store, run, stop, begin };
}
export type SongSearch = ReturnType<typeof newSearch>;

/** The editor's search, kept until its song is saved, cancelled or replaced (LIB-75); by the song's key. */
export const useKept = create<Record<string, SongSearch>>(() => ({}));
export function forgetSearch(key: string) {
  const { [key]: gone, ...rest } = useKept.getState();
  if (!gone) return false;
  gone.stop();
  useKept.setState(rest, true);
  return true;
}

/** The search of one song. `keep`: the editor's song, whose search outlives the window; else closing ends it. */
export function useSearch(song: SongAsked, had?: DetailsFound, picks?: SongChoices, keep?: string): SearchControl {
  const [s] = useState(() => (keep && useKept.getState()[keep]) || newSearch(song, had, picks));
  useEffect(() => {
    if (keep) {
      for (const k of Object.keys(useKept.getState())) if (k !== keep && k[0] === keep[0]) forgetSearch(k); // another song took its place
      useKept.setState({ [keep]: s });
    }
    const t = setTimeout(s.begin); // not twice when React mounts twice
    return () => { clearTimeout(t); if (!keep) s.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { ...s.store(), run: (more) => void s.run(song, more), setText: (text) => s.store.setState({ text }), setPicks: (to) => s.store.setState((x) => ({ picks: to(x.picks) })) };
}
