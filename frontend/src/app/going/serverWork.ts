// Long work on the server that this page starts, shown in the capsule while it runs.
import { discoverLibrary, getPlugins, pluginsKey, rebuildLibrary, type PluginsStatus } from "@/api";
import { queryClient } from "@/app/queryClient";
import { during } from "./going";

export const lookForFiles = () => during({ kind: "files", title: "Looking for New Files", note: "On the server" }, () => discoverLibrary(true));
export const rebuildIndex = () => during({ kind: "index", title: "Rebuilding the Index", note: "On the server" }, rebuildLibrary);

/** Follow a plugin being installed or updated until the server is done, also when Settings is left. */
export function followPlugin(title: string) {
  void during({ kind: "plugin", title, note: "On the server" }, async () => {
    for (let missed = 0; missed < 5; ) {
      await new Promise((r) => setTimeout(r, 1500));
      const now = await getPlugins().catch(() => null);
      if (!now) { missed++; continue; }
      missed = 0;
      queryClient.setQueryData<PluginsStatus>(pluginsKey, now);
      if (now.job.state !== "running") return;
    }
  });
}
