// Music Only for the searches of source plugins, kept on this device: `all` is the tick taken off.
import { create } from "zustand";

const KEY = "ametone.sourceSearch.all";
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

export const useAllAudio = create<{ all: boolean }>(() => ({ all: read() }));
export function setAllAudio(all: boolean) {
  useAllAudio.setState({ all });
  try { localStorage.setItem(KEY, all ? "1" : "0"); } catch { /* this visit only */ }
}
