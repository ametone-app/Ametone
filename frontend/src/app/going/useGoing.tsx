// Every status the capsule shows, in its order (docs/spec/notices.md NTC-02). A new one gets its line here.
import { useMemo, useState } from "react";
import { ArrowDownToLine, CloudOff, CloudUpload, DatabaseZap, FolderSearch, HardDrive, Import, Puzzle, Search } from "lucide-react";
import { retryServer, useAway } from "@/api/away";
import { useCanEdit, useConfig, useFolderAway } from "@/app/configStore";
import { navigate } from "@/app/router";
import { toastFail } from "@/app/toastFail";
import { useCounts, useEditorEntry } from "@/features/details/many/useSongs";
import { openManyDetails, useDetailsWindow } from "@/features/details/window";
import { ImportLists } from "@/features/download/source/ImportLists";
import { clearFailed, queueCount, stopQueue, useImportQueue } from "@/features/download/source/importQueue";
import { useOffline, type Why } from "@/features/offline/store";
import { useOfflinePrefs } from "@/features/offline/prefs";
import { keptKey } from "@/features/offline/plan";
import { useRepairs } from "@/features/library/repairs";
import { useAsks } from "./asks";
import { useTasks, type Going, type Task } from "./going";

const n = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

const when = (iso: string | null) => {
  if (!iso) return "as last seen";
  const d = new Date(iso), today = d.toDateString() === new Date().toDateString();
  // "12:20 AM" never breaks.
  return `from ${(today ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" })).replace(/\s/g, "\u00a0")}`;
};

function useLibraryAway(): Going | null {
  const { away, since } = useAway();
  const folder = useFolderAway();
  const [busy, setBusy] = useState(false);
  if (!away && !folder) return null;
  const retry = () => {
    setBusy(true);
    void (away ? retryServer() : useConfig.getState().load()).finally(() => setBusy(false));
  };
  return {
    key: "library", title: "Library Away", needs: true, icon: away ? <CloudOff aria-hidden /> : <HardDrive aria-hidden />, button: { label: "Retry", busy, onClick: retry },
    note: away
      ? `Can't reach the server. Showing your library ${when(since)}, and only tracks on this device play.`
      : "Can't reach the music folder. The server answers, but not the drive with the music. Only tracks on this device play.",
  };
}

function useImports(): Going | null {
  const { items, active, lost } = useImportQueue();
  const failed = items.filter((it) => it.state === "failed" || it.state === "notfound").length;
  if (!active && !failed) return null;
  const icon = <Import aria-hidden />;
  // Without an answer there is no count: it would stand still on an old number.
  if (lost) return { key: "import", title: "Importing", note: "Waiting for the server", icon };
  const act = (what: Promise<unknown>) => void what.catch((e) => toastFail("Could not change the import", "Import queue change failed", e));
  const more = <ImportLists items={items} />;
  if (!active) return { key: "import", title: `${n(failed, "Track")} Not Imported`, note: "Open to see why", needs: true, icon, more, button: { label: "Clear", onClick: () => act(clearFailed()) } };
  const { at, total, pct } = queueCount(items);
  return { key: "import", title: `Importing ${at} of ${total}`, note: items.find((it) => it.state === "working")?.title, progress: pct, icon, more, button: { label: "Stop", onClick: () => act(stopQueue()) } };
}

function useSearched(): Going | null {
  const { total, waiting, saving, onServer } = useCounts();
  const entry = useEditorEntry().search, kind = useDetailsWindow((s) => s.open?.kind);
  // Alone in its own window, or taken over by the editor: nothing to tell.
  if (!total || (total === 1 && (kind === "track" || (!onServer && (kind === "editor" || entry?.used))))) return null;
  const base = { key: "details", icon: <Search aria-hidden />, button: { label: "Show", onClick: openManyDetails } };
  if (saving) return { ...base, title: "Saving Details", note: n(saving, "song") };
  if (waiting) return { ...base, title: `Searching ${Math.min(total, total - waiting + 1)} of ${total}`, note: "Song details", progress: ((total - waiting) / total) * 100 };
  return { ...base, title: `${n(total, "Song")} Searched`, note: onServer ? "Waiting for Save or Discard" : "In Import", needs: true };
}

const FOR: Record<Why, string> = { wifi: "Wi-Fi", server: "the Server", space: "Space" };

/** Downloads still to come; Smart Downloads are not named. */
function useDownloads(): Going | null {
  const byTrack = useOffline((s) => s.byTrack), kept = useOffline((s) => s.kept);
  const order = useOfflinePrefs((s) => s.kept);
  const away = useAway((s) => s.away);
  return useMemo(() => {
    const mine = Object.values(byTrack).filter((t) => t.origin === "kept"), open = mine.filter((t) => t.state !== "stored");
    if (!open.length) return null;
    const first = order.find((k) => { const st = kept[keptKey(k)]; return st && st.stored < st.total; }), st = first && kept[keptKey(first)];
    const note = first && st ? (first.kind === "track" ? first.name : `${first.name}, ${st.stored} of ${st.total}`) : undefined;
    const base = { key: "offline", icon: <ArrowDownToLine aria-hidden />, note };
    const coming = open.filter((t) => t.state === "downloading").length;
    if (coming) {
      const lists = Object.values(kept).filter((k) => k.stored < k.total), ids = new Set(lists.flatMap((k) => k.ids));
      let have = 0;
      for (const id of ids) { const t = byTrack[id]; have += t?.state === "stored" ? 1 : t?.state === "downloading" ? t.progress : 0; }
      return { ...base, title: `Downloading ${n(coming, "Track")}`, progress: ids.size ? (have / ids.size) * 100 : undefined };
    }
    const count = (w: Why) => open.filter((t) => t.why === w).length;
    const why = (["wifi", "server", "space"] as const).reduce((a, b) => (count(b) > count(a) ? b : a));
    if (why === "server" && away) return null; // Library Away says it
    return {
      ...base, title: `${n(count(why), "Track")} Waiting for ${FOR[why]}`, needs: why === "space",
      ...(why === "space" ? { button: { label: "Show", onClick: () => navigate("#/settings/storage") } } : {}),
    };
  }, [byTrack, kept, order, away]);
}

function useChanges(): Going | null {
  const { away, pending, stuck } = useAway();
  const count = away ? pending : stuck;
  if (!count) return null;
  return {
    key: "changes", title: `${n(count, "Change")} Waiting`, icon: <CloudUpload aria-hidden />,
    note: count === 1 ? "It is safe here and goes to the server by itself." : "They are safe here and go to the server by themselves.",
  };
}

const TASK_ICON: Record<Task["kind"], typeof Search> = { upload: CloudUpload, files: FolderSearch, index: DatabaseZap, plugin: Puzzle };

export function useGoing(): Going[] {
  const canEdit = useCanEdit();
  const away = useLibraryAway(), repairs = useRepairs(), imports = useImports(), searched = useSearched(), downloads = useDownloads(), changes = useChanges(), asks = useAsks();
  const tasks = useTasks((s) => s.tasks);
  const work = tasks.map(({ key, kind, title, note, progress }) => { const Icon = TASK_ICON[kind]; return { key, title, note, progress, icon: <Icon aria-hidden /> }; });
  return [away, ...asks, repairs, canEdit ? imports : null, canEdit ? searched : null, downloads, ...work, changes].filter((g) => !!g);
}
