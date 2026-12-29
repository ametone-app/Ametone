// Which song the editor holds, as a key for its search: a library track (t...) or what Import opened (s...).
import { useSource } from "@/stores/downloadSource";
import { useEditTrack } from "@/stores/editTrack";
import { usePhoneImport } from "@/stores/phoneImport";
import { discardPending, usePending } from "./many/pending";
import { forgetSearch, useKept, type SongSearch } from "./useSearch";

const source = () => {
  const s = useSource.getState();
  return `s${s.sourceId || s.videoId || usePhoneImport.getState().file?.uri || s.url}`;
};

export function editorSong(): string {
  const ed = useEditTrack.getState().editing;
  return ed ? `t${ed.detail.id}` : source();
}

/** The server's list holds the editor's track too. */
const listed = () => {
  const id = useEditTrack.getState().editing?.detail.id;
  return id !== undefined && usePending.getState().songs[id] ? id : null;
};

/** Cancel, Save or New: the search goes with the song, from the list too. */
export function forgetEditorSearch() {
  const id = listed();
  if (forgetSearch(editorSong()) && id !== null) void discardPending([id]);
}

/** The editor's song and its search, when it has one; followed. */
export function useEditorSearch(): { id: number | null; search: SongSearch | null } {
  const id = useEditTrack((s) => s.editing?.detail.id ?? null);
  useSource((s) => s.sourceId || s.videoId || s.url);
  usePhoneImport((s) => s.file?.uri);
  const search = useKept((s) => s[editorSong()] ?? null);
  return { id, search };
}
