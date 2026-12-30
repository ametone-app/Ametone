// The Music Folder's permission is gone (after a reinstall, say): Allow Again, in the capsule, opens the picker at that
// folder. Favorites, plays and edits stay; the files are scanned again.
import { useEffect, useState } from "react";
import { chooseMusicFolder } from "@/api/local/changeFolder";
import { lostMusicFolder } from "@/api/local/library";
import { phonePlugin } from "@/api/local/native";
import { queryClient } from "@/app/queryClient";
import { toastInfo } from "@/app/toast";
import { toastFail } from "@/app/toastFail";

export function useLostFolder() {
  const [lost, setLost] = useState<{ uri: string; name: string } | null>(null);
  useEffect(() => {
    if (!phonePlugin()) return;
    const check = () => void lostMusicFolder().then(setLost);
    check();
    // Coming back to the app (the permission may have been given or taken in system settings meanwhile).
    const vis = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, []);
  const allow = async () => {
    if (!lost) return;
    try {
      const n = await chooseMusicFolder(lost.uri);
      if (n === null) return;
      setLost(await lostMusicFolder());
      toastInfo("Music Folder open again", n ? `${n} track${n === 1 ? "" : "s"} read.` : undefined);
      // full-refetch: the Music Folder is readable again: any number of the phone's tracks came back (read on the device).
      await queryClient.invalidateQueries();
    } catch (e) {
      toastFail("Could not use that folder", "Folder access failed", e);
    }
  };
  return { lost, allow };
}
