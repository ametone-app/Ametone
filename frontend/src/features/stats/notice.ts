// The server could not read its stats file (stats.py `_open`): said in the capsule once Stats was opened, until OK is
// pressed on this device. The Stats tab hands it over from the report it loads anyway.
import { useEffect } from "react";
import { create } from "zustand";
import type { Stats } from "@/api";
import { useConfig } from "@/app/configStore";

const KEY = "ametone.stats.notice";
type Notice = NonNullable<Stats["notice"]>;
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const useStore = create<{ notice: Notice | null; who: string; seen: string | null }>(() => ({ notice: null, who: "", seen: read() }));
const whose = () => useConfig.getState().config?.auth?.user?.id ?? "";

export function useHandNotice(notice: Stats["notice"]) {
  useEffect(() => { useStore.setState({ notice: notice ?? null, who: whose() }); }, [notice]);
}
/** Another account's is not shown. */
export function useStatsNotice(): Notice | null {
  const { notice, who, seen } = useStore(), me = useConfig((s) => s.config?.auth?.user?.id ?? "");
  return notice && who === me && seen !== notice.at ? notice : null;
}
export function dismissStats(at: string) {
  try { localStorage.setItem(KEY, at); } catch { /* this visit only */ }
  useStore.setState({ seen: at });
}
