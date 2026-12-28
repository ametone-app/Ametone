// Which details window is open: the editor's, one library song's, the list of several, or Copy From Library.
import { create } from "zustand";
import type { LibraryItem } from "@/api";
import { navigate } from "@/app/router";
import { paths } from "@/features/library/route";
import { useEditTrack } from "@/stores/editTrack";

export type DetailsTab = "search" | "history";
type Open = { kind: "editor"; tab: DetailsTab } | { kind: "track"; item: LibraryItem; tab: DetailsTab } | { kind: "many" } | { kind: "library" };

export const useDetailsWindow = create<{ open: Open | null }>(() => ({ open: null }));
export const openEditorDetails = (tab: DetailsTab) => useDetailsWindow.setState({ open: { kind: "editor", tab } });
/** The editor's search, on its own page. */
export function openInEditor() {
  const id = useEditTrack.getState().editing?.detail.id;
  navigate(id === undefined ? "import" : paths.edit(id));
  openEditorDetails("search");
}
/** A song's search; the track open in the editor has it there. */
export const openTrackDetails = (item: LibraryItem) => {
  if (useEditTrack.getState().editing?.detail.id === item.id) openInEditor();
  else useDetailsWindow.setState({ open: { kind: "track", item, tab: "search" } });
};
export const openManyDetails = () => useDetailsWindow.setState({ open: { kind: "many" } });
export const openFromLibrary = () => useDetailsWindow.setState({ open: { kind: "library" } });
export const closeDetails = () => useDetailsWindow.setState({ open: null });
