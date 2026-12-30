import { create } from "zustand";
import { APP_BUILD } from "./appBuild";

const KEY = "ametone.started";
const kept = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };

/** The Android app was used before on this device: its first page is over (Welcome.tsx). */
export const useStarted = create<{ done: boolean }>(() => ({ done: !APP_BUILD || kept() }));

export function started() {
  try { localStorage.setItem(KEY, "1"); } catch { /* storage off: it shows again at the next start */ }
  useStarted.setState({ done: true });
}
