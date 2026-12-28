// One library song's search in the server's list (LIB-75): it goes on with the window closed.
import { useEffect, useRef, useState } from "react";
import type { LibraryItem, SongAsked } from "@/api";
import { mineOfTrack } from "../plan";
import { SearchView } from "../SearchTab";
import { saveFound } from "../take";
import { wordsOf, type SearchControl } from "../useSearch";
import { closeDetails } from "../window";
import { choosePending, discardPending, followPending, searchOne, usePending } from "./pending";

function useListSearch(id: number, song: SongAsked): SearchControl {
  const s = usePending((p) => p.songs[id]);
  const [text, setText] = useState(() => s?.asked?.q ?? wordsOf(song));
  const [state, setState] = useState<"" | "asked" | "failed">("");
  const seen = useRef(false);
  const named = !!song.title.trim();
  const ask = (more?: Parameters<typeof searchOne>[1]) => {
    setState("asked");
    void searchOne(id, more).then((ok) => { if (!ok) setState("failed"); });
  };
  useEffect(() => {
    const t = setTimeout(() => {
      const has = usePending.getState().songs[id];
      if (!has) { if (named) ask(); }
      else if (has.state === "waiting") ask(has.asked ?? {}); // its turn may be minutes away
      else followPending();
    });
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Taken out of the list elsewhere: the window goes too.
  useEffect(() => {
    if (s) seen.current = true;
    else if (seen.current) closeDetails();
  }, [s]);
  const busy = s ? s.state === "waiting" || s.state === "searching" : named || state === "asked";
  const blank = s ? !named && !s.asked && s.state === "none" : !named && !state;
  return {
    phase: state === "failed" ? "done" : blank ? "blank" : busy ? "busy" : "done",
    done: s?.done ?? 0,
    found: state === "failed" ? { state: "none", why: "No source answered", match: null, matches: [], answers: {}, failed: [] } : s?.found ?? null,
    mineCover: s?.mine_cover, text, picks: s?.picks ?? {}, setText,
    run: (more = {}) => ask({ q: more.q, match: more.match }),
    setPicks: (to) => void choosePending({ ids: [id], picks: to(usePending.getState().songs[id]?.picks ?? {}) }),
  };
}

export function ListSearch({ item, song }: { item: LibraryItem; song: SongAsked }) {
  const mode = usePending((p) => p.mode);
  const search = useListSearch(item.id, song);
  const drop = () => { closeDetails(); if (usePending.getState().songs[item.id]) void discardPending([item.id]); };
  return <SearchView verb="Save" mine={mineOfTrack(item)} song={song} mode={mode} search={search} onCancel={drop} onTake={async (rows) => { if (await saveFound(item, rows)) drop(); }} />;
}
