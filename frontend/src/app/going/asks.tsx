// The decisions in the capsule (docs/spec/notices.md NTC-09): each stays until it is answered, or what it is about is settled.
import { useState } from "react";
import { CircleArrowUp, FolderLock, FolderOpen, History, Library } from "lucide-react";
import { compatOf } from "@/api/compat";
import { NO_FOLDER_PICKER, usePickers } from "@/api/local/pickers";
import { useConfig } from "@/app/configStore";
import { chooseFolder } from "@/features/connect/ConnectDialog";
import { connectToServer } from "@/features/connect/store";
import { useFolderQuestion } from "@/features/library/folderQuestion";
import { useLostFolder } from "@/features/library/lostFolder";
import { hideSetup, useSetupAsked } from "@/features/settings/SetupPrompt";
import { dismissStats, useStatsNotice } from "@/features/stats/notice";
import type { Going } from "./going";

const UPDATE = {
  "server-old": ["This Server Needs an Update", "This server is older than your app. Ask the server admin to update Ametone.", "Update Ametone on the server, then open the app again. Your music stays on the server."],
  "app-old": ["Update This App", "The server is newer than this app. Update the app to use it.", "Get the latest version from the same place you got this one."],
  "owner-old": ["The Library Server Needs an Update", "It is older than Ametone on this computer. Update Ametone on that server.", "If somebody else runs that server, ask them to update it."],
  "owner-new": ["Update Ametone on This Computer", "The library server is newer than Ametone here. Update it to use that library.", "Install the latest version, then open this library again."],
} as const;

/** The server and this app do not fit together (SRV-34, api/compat.ts): who needs the update. */
function useUpdate(): Going | null {
  const c = useConfig((s) => compatOf(s.config));
  if (c === "ok") return null;
  const [title, note, details] = UPDATE[c];
  return { key: `update-${c}`, title, note, needs: true, icon: <CircleArrowUp aria-hidden />, ask: { name: "Update Needed", short: "Versions don't match", details, buttons: [] } };
}

function useFolderAccess(): Going | null {
  const { lost, allow } = useLostFolder(), canChoose = usePickers((p) => p.folder);
  if (!lost) return null;
  return {
    key: "folder-access", title: "Can't Open Your Music Folder", needs: true, icon: <FolderLock aria-hidden />,
    note: canChoose ? `Choose "${lost.name}" again to restore access. Your tracks and Favorites are still saved.` : `${NO_FOLDER_PICKER} "${lost.name}" cannot be opened again here.`,
    ask: { name: "Folder Access Needed", short: `Access to "${lost.name}" was lost`, buttons: [{ label: "Allow Again", disabled: !canChoose, onClick: allow }] },
  };
}

function useNewTracks(): Going | null {
  const { ask, answer } = useFolderQuestion();
  if (!ask) return null;
  const some = `${ask.count} Track${ask.count === 1 ? "" : "s"} Found`;
  return {
    key: `folder-${ask.uri}`, title: `${some} in "${ask.name}"`, needs: true, icon: <FolderOpen aria-hidden />,
    note: "Keep them in your library, edit their details one by one, or leave them in Unresolved for later.",
    ask: { name: some, short: ask.name, buttons: [
      { label: "Review Later", leaves: true, onClick: () => answer("later") },
      { label: "Review", leaves: true, onClick: () => answer("each") },
      { label: "Add", look: "primary", onClick: () => answer("asIs") },
    ] },
  };
}

function useSetup(): Going | null {
  if (!useSetupAsked()) return null;
  return {
    key: "setup", title: "Set Up Your Library", needs: true, icon: <Library aria-hidden />, note: "Choose where to keep your music. Until then, downloads are only saved as files.",
    ask: { name: "Set Up Your Library", short: "Choose a folder or server", buttons: [
      { label: "Ametone Server", leaves: true, onClick: () => connectToServer() },
      { label: "Folder on This Computer", leaves: true, onClick: chooseFolder },
      { label: "Don't Show Again", look: "ghost", onClick: hideSetup },
    ] },
  };
}

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00` : iso).toLocaleDateString([], { day: "numeric", month: "long" });

/** The server could not read the stats file and kept it aside (stats.py `_open`). */
function useStats(): Going | null {
  const n = useStatsNotice();
  if (!n) return null;
  return {
    key: `stats-${n.at}`, title: n.restored ? "Stats Restored from a Copy" : "Stats Started Over", needs: true, icon: <History aria-hidden />,
    note: `On ${day(n.at)} the server could not read its stats file. ${n.restored ? `It went on from its copy of ${day(n.restored)}.` : "There was no copy to go on from."}`,
    ask: {
      name: n.restored ? "Stats Restored" : "Stats Started Over", short: n.restored ? `Copy of ${day(n.restored)}` : "There was no copy",
      details: n.kept_as ? `The old file is kept as ${n.kept_as}.` : undefined, buttons: [{ label: "OK", onClick: () => dismissStats(n.at) }],
    },
  };
}

/** Those that wait, the most pressing first. */
export function useAsks(): Going[] {
  const [busy, setBusy] = useState<string | null>(null);
  return [useUpdate(), useFolderAccess(), useNewTracks(), useSetup(), useStats()].filter((g) => !!g).map((g) => ({
    ...g, ask: { ...g.ask!, buttons: g.ask!.buttons.map((b) => ({
      ...b, disabled: b.disabled || busy === g.key,
      // One press at a time: the second of a double tap does nothing.
      onClick: () => { if (busy) return; setBusy(g.key); void Promise.resolve(b.onClick()).finally(() => setBusy(null)); },
    })) },
  }));
}
